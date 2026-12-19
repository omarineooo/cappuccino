import { randomUUID } from "node:crypto";
import { getProblem } from "@/lib/data/problems";
import { requireUser, tooMany } from "@/lib/server/guard";
import { envLimit, rateLimit, readJson } from "@/lib/server/limits";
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
 * Signed-in users only, one run at a time.
 * The browser never sees JUDGE0_URL or JUDGE0_AUTH_TOKEN.
 */

export const maxDuration = 60;

const MAX_CODE_BYTES = 64_000;
const MAX_SAMPLE_CHARS = 10_000;
const MAX_BODY_BYTES = 400_000;
const MAX_RUN_MS = 55_000;

/** Judge0's own default ceilings: it answers 422 to anything above them. */
const MAX_WALL_SEC = 20;
const MAX_MEMORY_KB = 512_000;

/** Judge0 CE language ids; override with JUDGE0_LANG_CPP / _PYTHON / _JAVA. */
const DEFAULT_LANGUAGE_IDS: Record<Language, number> = { cpp: 54, python: 71, java: 62 };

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
  14: "runtime_error", // exec format error
};

interface Judge0Submission {
  token?: string;
  stdout?: string | null;
  stderr?: string | null;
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

function judge0Url(): string | undefined {
  return process.env.JUDGE0_URL?.trim().replace(/\/+$/, "") || undefined;
}

function judge0Token(): string | undefined {
  return process.env.JUDGE0_AUTH_TOKEN?.trim() || undefined;
}

function languageId(language: Language): number {
  const override = Number(process.env[`JUDGE0_LANG_${language.toUpperCase()}`]);
  return Number.isInteger(override) && override > 0 ? override : DEFAULT_LANGUAGE_IDS[language];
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

const clampNumber = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Keeps well-formed samples only. */
function toSamples(value: unknown): TestCase[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((sample: { input?: unknown; output?: unknown } | null) =>
    typeof sample?.input === "string" && typeof sample.output === "string" ? [{ input: sample.input, output: sample.output }] : [],
  );
}

/**
 * Limits and tests come from our own data, never from the request. The one
 * exception is a Barista problem, which exists only in the user's browser: it
 * gets small hard caps and is never stored as a verified result.
 */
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
        samples: toSamples(data.samples),
      };
    }
  }

  const bundled = getProblem(id);
  if (bundled) return { ...bundled, samples: toSamples(bundled.samples) };

  if (!custom || typeof custom !== "object") return null;
  const samples = toSamples(custom.samples);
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
  const db = mode === "full" ? createAdminClient() : null;
  if (db) {
    const { data, error } = await db
      .from("problem_tests")
      .select("input, output")
      .eq("problem_id", problem.id)
      .order("position", { ascending: true });
    // Judging on the samples instead would hand out a false "accepted".
    if (error) throw new Error(`Hidden tests could not be read: ${error.message}`);
    const hidden = toSamples(data);
    if (hidden.length) return { tests: hidden, hidden: true };
  }
  return { tests: problem.samples, hidden: false };
}

const toBase64 = (text: unknown) => Buffer.from(String(text ?? "")).toString("base64");
const fromBase64 = (text: string | null | undefined) => (text == null ? text : Buffer.from(text, "base64").toString("utf8"));

/**
 * Queues the run and returns its token. Never `wait=true`: that makes Judge0 run
 * the code inside its web process, which skips the queue limit and forces that
 * container to be privileged. Base64, because Judge0 fails
 * on output that is not UTF-8.
 */
async function submit(base: string, token: string | undefined, payload: Record<string, unknown>): Promise<string> {
  const response = await fetch(`${base}/submissions?base64_encoded=true&wait=false`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { "X-Auth-Token": token } : {}),
    },
    body: JSON.stringify({
      ...payload,
      source_code: toBase64(payload.source_code),
      stdin: toBase64(payload.stdin),
      expected_output: toBase64(payload.expected_output),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    throw new Error(`Judge0 refused the submission (HTTP ${response.status}).${detail ? ` ${detail}` : ""}`);
  }
  const created = (await response.json()) as Judge0Submission;
  if (!created.token) throw new Error("Judge0 returned no submission token.");
  return created.token;
}

/** Polls until the run leaves the queue (1) and the sandbox (2), or time is up. */
async function waitFor(base: string, token: string | undefined, id: string, deadline: number): Promise<Judge0Submission> {
  const url = `${base}/submissions/${encodeURIComponent(id)}?base64_encoded=true&fields=status,stdout,compile_output,message,time,memory`;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const response = await fetch(url, {
      headers: token ? { "X-Auth-Token": token } : undefined,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Judge0 status check failed (HTTP ${response.status}).`);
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
 * `verified`. Returns the row id, or undefined when nothing was written: a
 * storage problem must not change the verdict.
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

/** Users with a run in progress: one at a time each. */
const active = new Set<string>();

export async function POST(request: Request) {
  const base = judge0Url();
  if (!base) return jsonError(503, "not_configured", "Judge0 is not configured on the server.");

  const user = await requireUser(request);
  if (user instanceof Response) return user;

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
  if (language !== "cpp" && language !== "python" && language !== "java") {
    return jsonError(400, "bad_request", "Unknown language.");
  }

  const wait = rateLimit(`judge:${user.id}`, 10, 60_000);
  if (wait) return tooMany(wait);

  const problem = await resolveProblem(problemId, custom);
  if (!problem) return jsonError(400, "bad_request", "Unknown problem.");

  const token = judge0Token();
  const id = languageId(language);

  // Checked and taken with no await in between, so two requests cannot both pass.
  if (active.has(user.id)) return tooMany(5);
  // 429, not 503: the browser reads 503 as "no judge here" and uses the mock one.
  if (active.size >= envLimit("JUDGE_MAX_ACTIVE", 8)) return tooMany(5);
  active.add(user.id);

  return eventStream(async (send) => {
    try {
    const { tests, hidden } = await loadTests(problem, mode === "full" ? "full" : "samples");
    if (!tests.length) throw new PublicError("This problem has no tests to run.");
    const deadline = Date.now() + MAX_RUN_MS;

    let passed = 0;
    let failedTest: number | undefined;
    let verdict: Verdict = "accepted";
    let compileOutput: string | undefined;
    let timeMs = 0;
    let memoryKb = 0;

    for (let index = 0; index < tests.length; index++) {
      // The tab is gone: stop spending judge time on it.
      if (request.signal.aborted) return;
      if (Date.now() > deadline) throw new PublicError("Judging took too long. Try again.");
      const test = index + 1;
      send({ type: "progress", test, total: tests.length } satisfies JudgeStreamEvent);

      const submitted = await submit(base, token, {
        source_code: code,
        language_id: id,
        stdin: tests[index].input,
        expected_output: tests[index].output,
        cpu_time_limit: problem.timeLimitSec,
        wall_time_limit: Math.min(MAX_WALL_SEC, Math.max(5, problem.timeLimitSec * 3)),
        memory_limit: Math.min(MAX_MEMORY_KB, problem.memoryLimitMb * 1024),
        enable_per_process_and_thread_time_limit: false,
        enable_per_process_and_thread_memory_limit: false,
        enable_network: false,
        number_of_runs: 1,
      });
      const run = await waitFor(base, token, submitted, deadline);

      timeMs = Math.max(timeMs, Math.round(Number(run.time ?? 0) * 1000));
      memoryKb = Math.max(memoryKb, Number(run.memory ?? 0));

      const statusId = run.status?.id ?? 0;
      // Judge0 itself failed. Never report that as the student's mistake.
      if (statusId === 13) throw new Error(`Judge0 internal error: ${run.message ?? "no detail"}`);
      const outcome = VERDICT_BY_STATUS[statusId] ?? "runtime_error";

      if (outcome === "compilation_error") {
        verdict = "compilation_error";
        failedTest = 1;
        compileOutput = (run.compile_output || run.message || "Compilation failed.").slice(0, 4000);
        break;
      }

      if (outcome === "accepted" && !outputMatches(run.stdout, tests[index].output)) {
        // Judge0 already compares, but a custom checker is not wired yet: re-check here.
        verdict = "wrong_answer";
        failedTest = test;
        break;
      }

      if (outcome !== "accepted") {
        verdict = outcome;
        failedTest = test;
        break;
      }

      passed = test;
    }

    const result: JudgeResult = {
      verdict,
      passedTests: passed,
      totalTests: tests.length,
      failedTest,
      // Exact usage on a failed hidden test says something about that test's input.
      timeMs: hidden && verdict !== "accepted" ? 0 : timeMs,
      memoryKb: hidden && verdict !== "accepted" ? 0 : memoryKb,
      ...(compileOutput ? { compileOutput } : {}),
    };

    if (record === true && mode === "full") {
      result.submissionId = await saveSubmission(user.id, problem, language, code, result, hidden && problem.source !== "barista");
    }
    send({ type: "result", result } satisfies JudgeStreamEvent);
    } finally {
      active.delete(user.id);
    }
  });
}
