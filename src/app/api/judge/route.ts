import { randomUUID } from "node:crypto";
import { getProblem } from "@/lib/data/problems";
import { requireUser, tooMany } from "@/lib/server/guard";
import { describeJudgeFailure, judge0Endpoint, type JudgeEndpoint } from "@/lib/server/judge0-endpoint";
import { clientIp, envLimit, ipKey, rateLimit, readJson } from "@/lib/server/limits";
import { PublicError, eventStream, jsonError } from "@/lib/server/sse";
import type { JudgeRequestBody, JudgeStreamEvent } from "@/lib/services/protocol";
import { createAdminClient } from "@/lib/supabase/admin";
import type { JudgeResult, Language, Verdict } from "@/lib/types";

/**
 * POST /api/judge - runs a submission on Judge0 and streams progress back.
 *
 * Request  : JudgeRequestBody (see src/lib/services/protocol.ts)
 * Response : text/event-stream of JudgeStreamEvent
 *            { type: "progress", test, total }  … one per test, then
 *            { type: "result", result: JudgeResult }   or { type: "error", message }
 *
 * Security:
 *  - With accounts configured (Supabase), signed-in users only, one run at a time,
 *    10 runs a minute. Without accounts (the offline demo) callers are limited by
 *    address and nothing is stored.
 *  - Limits and tests come from our own data (database, then the bundled archive),
 *    never from the request. Only a Barista problem carries its samples, with hard
 *    caps, and its runs are never marked verified.
 *  - Only the server stores submissions, with the service role.
 *
 * Judge0 shapes (public CE, self-hosted, RapidAPI) are chosen in
 * src/lib/server/judge0-endpoint.ts. The browser never sees a Judge0 key.
 * Everything on the wire is base64: some dataset tests carry bytes that are not
 * UTF-8, and Judge0 rejects those as plain text.
 */

export const maxDuration = 60;

const MAX_CODE_BYTES = 64_000;
const MAX_SAMPLE_CHARS = 10_000;
const MAX_BODY_BYTES = 400_000;
const MAX_RUN_MS = 55_000;
/** Base64 ceiling for one submission. A test over it is skipped, never sent. */
const MAX_SUBMISSION_BASE64 = 8_000_000;

/** Judge0's own default ceilings: it answers 422 to anything above them. */
const MAX_WALL_SEC = 20;
const MAX_MEMORY_KB = 512_000;

/** Judge0 CE language ids; override with JUDGE0_LANG_CPP / _PYTHON / _JAVA. */
const DEFAULT_LANGUAGE_IDS: Record<Language, number> = {
  cpp: 54, // C++ (GCC 9.2)
  c: 50, // C (GCC 9.2)
  python: 71, // Python 3.8
  java: 62, // Java (OpenJDK 13)
  javascript: 63, // Node.js 12
  go: 60, // Go 1.13
  rust: 73, // Rust 1.40
  kotlin: 78, // Kotlin 1.3
  csharp: 51, // C# (Mono 6.6)
};

const VERDICT_BY_STATUS: Record<number, Verdict> = {
  3: "accepted",
  4: "wrong_answer",
  5: "time_limit",
  6: "compilation_error",
  7: "runtime_error", // SIGSEGV
  8: "runtime_error", // SIGXFSZ
  9: "runtime_error", // SIGFPE
  10: "runtime_error", // SIGABRT
  11: "runtime_error", // NZEC
  12: "runtime_error", // other
};

/** Judge0 faults that say nothing about the submitted code. */
const JUDGE_FAULT_BY_STATUS: Record<number, string> = {
  13: "The judge had an internal error. Your code did not cause it; try again in a moment.",
  14: "The judge could not run the compiled program. That is a judge setup problem, not your code.",
};

interface Judge0Submission {
  token?: string;
  stdout?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id: number; description?: string };
}

interface TestCase {
  input: string;
  output: string;
}

interface JudgeProblem {
  id: string;
  title: string;
  source: "codeforces" | "barista";
  rating: number;
  timeLimitSec: number;
  memoryLimitMb: number;
  samples: TestCase[];
}

function languageId(language: Language): number {
  const override = Number(process.env[`JUDGE0_LANG_${language.toUpperCase()}`]);
  return Number.isInteger(override) && override > 0 ? override : DEFAULT_LANGUAGE_IDS[language];
}

const clampNumber = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};

/**
 * Keeps well-formed tests only, and drops tests with an empty expected output:
 * a program that prints nothing would "pass" them.
 */
function toTests(value: unknown): TestCase[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((test: { input?: unknown; output?: unknown } | null) =>
    typeof test?.input === "string" && typeof test.output === "string" && test.output.trim() !== ""
      ? [{ input: test.input, output: test.output }]
      : [],
  );
}

/** Limits and tests come from our own data, never from the request (Barista aside). */
async function resolveProblem(id: string, custom: JudgeRequestBody["custom"]): Promise<JudgeProblem | null> {
  const db = createAdminClient();
  if (db) {
    const { data, error } = await db
      .from("problems")
      .select("id, title, source, rating, samples, time_limit_sec, memory_limit_mb")
      .eq("id", id)
      .maybeSingle();
    if (error) console.error("[judge] problem lookup", error.message);
    if (data) {
      return {
        id,
        title: data.title ?? "",
        source: data.source === "barista" ? "barista" : "codeforces",
        rating: data.rating ?? 0,
        timeLimitSec: clampNumber(data.time_limit_sec, 1, 1, 15),
        memoryLimitMb: clampNumber(data.memory_limit_mb, 256, 16, 512),
        samples: toTests(data.samples),
      };
    }
  }

  const bundled = getProblem(id);
  if (bundled) return { ...bundled, samples: toTests(bundled.samples) };

  // Only Barista problems (ids start with "brew-") may bring their own samples.
  if (!id.startsWith("brew-") || !custom || typeof custom !== "object") return null;
  const samples = toTests(custom.samples);
  if (!samples.length || samples.length > 3) return null;
  if (samples.some((s) => s.input.length > MAX_SAMPLE_CHARS || s.output.length > MAX_SAMPLE_CHARS)) return null;
  return {
    id,
    title: typeof custom.title === "string" ? custom.title.slice(0, 120) : "",
    source: "barista",
    rating: Math.round(clampNumber(custom.rating, 800, 800, 3500)),
    timeLimitSec: clampNumber(custom.timeLimitSec, 1, 1, 5),
    memoryLimitMb: clampNumber(custom.memoryLimitMb, 256, 64, 512),
    samples,
  };
}

/**
 * Full runs use the hidden tests when they exist; otherwise the statement samples.
 * `hidden` tells which: passing samples only proves the answers were readable.
 */
async function loadTests(problem: JudgeProblem, mode: "samples" | "full"): Promise<{ tests: TestCase[]; hidden: boolean }> {
  const db = mode === "full" && problem.source !== "barista" ? createAdminClient() : null;
  if (db) {
    const { data, error } = await db
      .from("problem_tests")
      .select("input, output")
      .eq("problem_id", problem.id)
      .order("position", { ascending: true });
    // Judging on the samples instead would hand out a false "accepted".
    if (error) throw new Error(`Hidden tests could not be read: ${error.message}`);
    const hidden = toTests(data);
    if (hidden.length) return { tests: hidden, hidden: true };
  }
  return { tests: problem.samples, hidden: false };
}

const toBase64 = (text: unknown) => Buffer.from(String(text ?? ""), "utf8").toString("base64");
const fromBase64 = (text: string | null | undefined) => {
  if (typeof text !== "string" || text === "") return "";
  try {
    return Buffer.from(text, "base64").toString("utf8");
  } catch {
    return "";
  }
};

interface JudgeRefusal extends Error {
  status?: number;
}

function refusal(status: number, body: string, endpoint: JudgeEndpoint): JudgeRefusal {
  const sentence = describeJudgeFailure(status, body.slice(0, 400), endpoint.mode);
  // Judge0's own wording may quote its address: keep it in the log, not the browser.
  const error = new PublicError(sentence ?? `The judge refused the submission (HTTP ${status}).`) as JudgeRefusal;
  error.status = status;
  return error;
}

/**
 * Queues the run and returns its token. Never `wait=true`: that makes Judge0 run
 * the code inside its web process, which skips the queue limit.
 */
async function submit(endpoint: JudgeEndpoint, payload: Record<string, unknown>): Promise<string> {
  const response = await fetch(`${endpoint.base}/submissions?base64_encoded=true&wait=false`, {
    method: "POST",
    headers: { "content-type": "application/json", ...endpoint.headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw refusal(response.status, await response.text().catch(() => ""), endpoint);
  const created = (await response.json()) as Judge0Submission;
  if (!created.token) throw new Error("Judge0 returned no submission token.");
  return created.token;
}

/** Polls until the run leaves the queue (1) and the sandbox (2), or time is up. */
async function waitFor(endpoint: JudgeEndpoint, token: string, deadline: number): Promise<Judge0Submission> {
  const url = `${endpoint.base}/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=status,stdout,compile_output,message,time,memory`;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const response = await fetch(url, { headers: endpoint.headers, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!response.ok) throw refusal(response.status, await response.text().catch(() => ""), endpoint);
    const run = (await response.json()) as Judge0Submission;
    if (run.status && run.status.id > 2) {
      return {
        ...run,
        stdout: fromBase64(run.stdout),
        compile_output: fromBase64(run.compile_output),
        message: fromBase64(run.message),
      };
    }
  }
  throw new PublicError("Judging took too long. Try again.");
}

function outputMatches(actual: string | null | undefined, expected: string) {
  if (!expected.trim()) return false;
  const normalize = (text: string) =>
    text
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+$/, ""))
      .join("\n")
      .replace(/\n+$/, "")
      .trim();
  return normalize(actual ?? "") === normalize(expected);
}

/**
 * Stores the run with the service role, the only writer allowed to set
 * `verified`. A storage problem must not change the verdict.
 */
async function saveSubmission(
  userId: string,
  problem: JudgeProblem,
  language: Language,
  code: string,
  result: JudgeResult,
  verified: boolean,
): Promise<string | undefined> {
  const db = createAdminClient();
  if (!db) return undefined;
  const id = `run_${randomUUID()}`;
  const { error } = await db.from("submissions").insert({
    id,
    user_id: userId,
    problem_id: problem.id,
    problem_title: problem.title,
    source: problem.source,
    rating: problem.rating,
    language,
    code,
    verdict: result.verdict,
    passed_tests: result.passedTests,
    total_tests: result.totalTests,
    failed_test: result.failedTest ?? null,
    time_ms: result.timeMs,
    memory_kb: result.memoryKb,
    verified,
  });
  if (error) {
    console.error("[judge] submission not stored", error.message);
    return undefined;
  }
  return id;
}

/** True when the anti-cheat guard closed this problem for this user. */
async function isLocked(userId: string, problemId: string): Promise<boolean> {
  const db = createAdminClient();
  if (!db) return false;
  const { data } = await db.from("problem_locks").select("problem_id").eq("user_id", userId).eq("problem_id", problemId).maybeSingle();
  return Boolean(data);
}

/** First verified Accepted moves the level; any later one returns gained 0. */
async function awardSolve(userId: string, problem: JudgeProblem): Promise<JudgeResult["award"]> {
  const db = createAdminClient();
  if (!db) return undefined;
  const { data, error } = await db.rpc("award_solve", {
    p_user: userId,
    p_problem: problem.id,
    p_rating: problem.rating,
    p_barista: problem.source === "barista",
  });
  if (error) {
    console.error("[judge] award", error.message);
    return undefined;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return undefined;
  return { before: row.level_before, after: row.level_after, gained: row.gained };
}

/** Callers with a run in progress: one at a time each. */
const active = new Set<string>();

const accountsConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

export async function POST(request: Request) {
  const endpoint = judge0Endpoint();
  if (!endpoint) return jsonError(503, "not_configured", "Judge0 is not configured on the server.");

  // Who is calling. With accounts: a signed-in user. Without (offline demo): the
  // address, held to a small budget, and nothing is ever stored.
  let caller: string;
  let userId: string | null = null;
  if (accountsConfigured()) {
    const user = await requireUser(request);
    if (user instanceof Response) return user;
    userId = user.id;
    caller = `user:${user.id}`;
  } else {
    const site = request.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return jsonError(403, "forbidden", "Cross-site requests are not allowed.");
    caller = `anon:${ipKey(clientIp(request.headers))}`;
  }

  const read = await readJson(request, MAX_BODY_BYTES);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);

  const { problemId, language, code, mode, record, custom } = (read.value ?? {}) as Partial<JudgeRequestBody>;
  if (typeof problemId !== "string" || !/^[\w./-]{1,64}$/.test(problemId)) {
    return jsonError(400, "bad_request", "A problem is required.");
  }
  if (typeof code !== "string" || !code.trim()) {
    return jsonError(400, "bad_request", "Source code is required.");
  }
  if (Buffer.byteLength(code) > MAX_CODE_BYTES) {
    return jsonError(413, "too_large", "Source code is larger than 64 KB.");
  }
  if (typeof language !== "string" || !Object.hasOwn(DEFAULT_LANGUAGE_IDS, language)) {
    return jsonError(400, "bad_request", "Unknown language.");
  }

  const wait = rateLimit(`judge:${caller}`, userId ? 10 : 6, 60_000);
  if (wait) return tooMany(wait);

  const problem = await resolveProblem(problemId, custom);
  if (!problem) return jsonError(400, "bad_request", "Unknown problem.");
  if (userId && (await isLocked(userId, problem.id))) {
    return jsonError(403, "forbidden", "This problem was closed by the anti-cheat guard.");
  }

  // Checked and taken with no await in between, so two requests cannot both pass.
  if (active.has(caller)) return tooMany(5);
  // 429, not 503: the browser reads 503 as "no judge here" and uses the mock one.
  if (active.size >= envLimit("JUDGE_MAX_ACTIVE", 8)) return tooMany(5);
  active.add(caller);

  const languageCode = languageId(language);
  const sourceCode = toBase64(code);

  return eventStream(async (send) => {
    try {
      const { tests, hidden } = await loadTests(problem, mode === "full" ? "full" : "samples");
      if (!tests.length) throw new PublicError("This problem has no tests to run.");
      const deadline = Date.now() + MAX_RUN_MS;

      let ran = 0;
      let passed = 0;
      let failedTest: number | undefined;
      let verdict: Verdict = "accepted";
      let compileOutput: string | undefined;
      let timeMs = 0;
      let memoryKb = 0;
      let skipped = 0;

      // Tests run a few at a time in parallel: a 40-test problem takes seconds,
      // not a minute. The verdict is still the first failing test in order.
      const WINDOW = envLimit("JUDGE_PARALLEL_TESTS", 4);
      const payload = (index: number) => ({
        source_code: sourceCode,
        language_id: languageCode,
        stdin: toBase64(tests[index].input),
        expected_output: toBase64(tests[index].output),
        cpu_time_limit: problem.timeLimitSec,
        wall_time_limit: Math.min(MAX_WALL_SEC, Math.max(5, problem.timeLimitSec * 3)),
        memory_limit: Math.min(MAX_MEMORY_KB, problem.memoryLimitMb * 1024),
        enable_per_process_and_thread_time_limit: false,
        enable_per_process_and_thread_memory_limit: false,
        enable_network: false,
        number_of_runs: 1,
      });

      /** Runs one test; null when Judge0 refused that payload (the test is skipped). */
      const runTest = async (index: number): Promise<Judge0Submission | null> => {
        const body = payload(index);
        if (sourceCode.length + body.stdin.length + body.expected_output.length > MAX_SUBMISSION_BASE64) return null;
        try {
          return await waitFor(endpoint, await submit(endpoint, body), deadline);
        } catch (error) {
          const status = (error as JudgeRefusal).status;
          // 400/413/422: this payload was refused, the judge itself is fine.
          if (status === 400 || status === 413 || status === 422) return null;
          throw error;
        }
      };

      judging: for (let start = 0; start < tests.length; start += WINDOW) {
        // The tab is gone: stop spending judge time on it.
        if (request.signal.aborted) return;
        if (Date.now() > deadline) throw new PublicError("Judging took too long. Try again.");

        const indexes = Array.from({ length: Math.min(WINDOW, tests.length - start) }, (_, k) => start + k);
        const runs = await Promise.all(indexes.map(runTest));

        for (let k = 0; k < indexes.length; k++) {
          const index = indexes[k];
          const run = runs[k];
          if (!run) {
            skipped += 1;
            continue;
          }
          send({ type: "progress", test: index + 1, total: tests.length } satisfies JudgeStreamEvent);
          ran += 1;
          timeMs = Math.max(timeMs, Math.round(Number(run.time ?? 0) * 1000));
          memoryKb = Math.max(memoryKb, Number(run.memory ?? 0));

          const statusId = run.status?.id ?? 0;
          const fault = JUDGE_FAULT_BY_STATUS[statusId];
          if (fault) throw new PublicError(fault);
          const outcome = VERDICT_BY_STATUS[statusId] ?? "runtime_error";

          if (outcome === "compilation_error") {
            verdict = "compilation_error";
            failedTest = 1;
            compileOutput = (run.compile_output || run.message || "Compilation failed.").slice(0, 4000);
            break judging;
          }
          if (outcome === "accepted" && !outputMatches(run.stdout, tests[index].output)) {
            verdict = "wrong_answer";
            failedTest = index + 1;
            break judging;
          }
          if (outcome !== "accepted") {
            verdict = outcome;
            failedTest = index + 1;
            break judging;
          }
          passed += 1;
        }
      }

      // Nothing was judged: never report a verdict nobody earned.
      if (!ran) throw new PublicError("The judge could not run any of this problem's tests.");
      if (skipped) console.warn(`[judge] ${problem.id}: skipped ${skipped}/${tests.length} tests that could not be sent`);

      const result: JudgeResult = {
        verdict,
        passedTests: passed,
        // Tests Judge0 could not take are left out of the count.
        totalTests: tests.length - skipped,
        failedTest,
        // Exact usage on a failed hidden test says something about that test's input.
        timeMs: hidden && verdict !== "accepted" ? 0 : timeMs,
        memoryKb: hidden && verdict !== "accepted" ? 0 : memoryKb,
        ...(compileOutput ? { compileOutput } : {}),
      };

      if (userId && record === true && mode === "full") {
        const verified = hidden || problem.source === "barista" || Boolean(getProblem(problem.id));
        result.submissionId = await saveSubmission(userId, problem, language, code, result, hidden && problem.source !== "barista");
        // Bundled and Barista problems have no hidden tests: their samples are the full set.
        if (verdict === "accepted" && verified) result.award = await awardSolve(userId, problem);
      }
      send({ type: "result", result } satisfies JudgeStreamEvent);
    } finally {
      active.delete(caller);
    }
  });
}
