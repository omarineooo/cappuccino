import { eventStream, jsonError } from "@/lib/server/sse";
import type { JudgeRequestBody, JudgeStreamEvent } from "@/lib/services/protocol";
import { describeJudgeFailure, judge0Endpoint, type JudgeEndpoint } from "@/lib/server/judge0-endpoint";
import type { JudgeResult, Language, Problem, Verdict } from "@/lib/types";

/**
 * POST /api/judge - runs a submission on Judge0 and streams progress back.
 *
 * Request  : JudgeRequestBody (see src/lib/services/protocol.ts)
 * Response : text/event-stream of JudgeStreamEvent
 *            { type: "progress", test, total }  … one per test, then
 *            { type: "result", result: JudgeResult }   or { type: "error", message }
 *
 * Three Judge0 shapes are supported, chosen in src/lib/server/judge0-endpoint.ts:
 * the public CE instance (the default), a self-hosted one (JUDGE0_URL +
 * JUDGE0_AUTH_TOKEN) or hosted Judge0 CE on RapidAPI (JUDGE0_RAPIDAPI_KEY). The
 * browser never sees either key.
 *
 * A test whose expected output is empty is never run: a program that prints
 * nothing would match it and the submission would come back Accepted. The
 * dataset carries such tests, so they are dropped here as well as in the
 * importer, and a problem left with none falls back to its samples.
 *
 * Everything on the wire is base64 (base64_encoded=true). Some dataset tests
 * carry bytes that cannot be converted to UTF-8, and Judge0 rejects the whole
 * submission with HTTP 400 when they are sent as plain text.
 */

export const maxDuration = 60;

const MAX_CODE_BYTES = 64_000;
/** Base64 ceiling for one submission. A test over it is skipped, never sent. */
const MAX_SUBMISSION_BASE64 = 8_000_000;

/** A refusal that carries the HTTP status, so the caller can tell a bad payload from a bad judge. */
interface JudgeError extends Error {
  status?: number;
}

/** UTF-8 bytes as base64: what Judge0 wants with base64_encoded=true. */
function encodeField(value: string | null | undefined): string {
  return Buffer.from(value ?? "", "utf8").toString("base64");
}

/** Base64 back to text. Null, absent or unreadable means "nothing", never the string "null". */
function decodeField(value: string | null | undefined): string {
  if (typeof value !== "string" || value === "") return "";
  try {
    return Buffer.from(value, "base64").toString("utf8");
  } catch {
    return "";
  }
}

/** Judge0 answers in base64; the rest of this file works in plain text. */
function decodeSubmission(run: Judge0Submission): Judge0Submission {
  return {
    ...run,
    stdout: decodeField(run.stdout),
    stderr: decodeField(run.stderr),
    compile_output: decodeField(run.compile_output),
    message: decodeField(run.message),
  };
}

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
};

/**
 * Judge0 faults that say nothing about the submitted code. They end the run with
 * a sentence instead of a verdict, so a judge problem is never reported as the
 * student's mistake.
 */
const JUDGE_FAULT_BY_STATUS: Record<number, string> = {
  13: "Judge0 had an internal error while running this submission. Your code did not cause it; try again in a moment.",
  14: "Judge0 could not run the compiled program (exec format error). That is a judge setup problem, not your code.",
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

function languageId(language: Language): number {
  const override = Number(process.env[`JUDGE0_LANG_${language.toUpperCase()}`]);
  return Number.isInteger(override) && override > 0 ? override : DEFAULT_LANGUAGE_IDS[language];
}

/**
 * Drops tests with an empty expected output. Such a test can only ever "pass",
 * because a program that prints nothing matches nothing, so judging on it would
 * report a verdict the run did not earn.
 */
function usableTests(tests: TestCase[]): TestCase[] {
  return tests.filter((test) => typeof test.output === "string" && test.output.trim() !== "");
}

/**
 * Full runs use the hidden tests stored in Supabase when they exist; otherwise
 * every run judges the statement samples (the dataset import is a separate step).
 */
async function loadTests(problem: Problem, mode: "samples" | "full"): Promise<TestCase[]> {
  if (mode === "full") {
    const hidden = usableTests(await hiddenTests(problem.id));
    if (hidden.length) return hidden;
  }
  return usableTests((problem.samples ?? []).map((s) => ({ input: s.input ?? "", output: s.output ?? "" })));
}

async function hiddenTests(problemId: string): Promise<TestCase[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return [];

  try {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db
      .from("problem_tests")
      .select("input, output")
      .eq("problem_id", problemId)
      .order("position", { ascending: true });
    if (error || !data) return [];
    return data.filter((row) => typeof row.input === "string" && typeof row.output === "string") as TestCase[];
  } catch {
    return [];
  }
}

async function submit(endpoint: JudgeEndpoint, payload: Record<string, unknown>): Promise<Judge0Submission> {
  const response = await fetch(`${endpoint.base}/submissions?base64_encoded=true&wait=true`, {
    method: "POST",
    headers: { "content-type": "application/json", ...endpoint.headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) throw refusal(response.status, await response.text().catch(() => ""), endpoint.mode);
  return decodeSubmission((await response.json()) as Judge0Submission);
}

/** A refusal that keeps its HTTP status, so one bad test is not the whole run's problem. */
function refusal(status: number, body: string, mode: JudgeEndpoint["mode"]): JudgeError {
  const detail = body.slice(0, 400);
  const sentence = describeJudgeFailure(status, detail, mode);
  const error = new Error(
    sentence ?? `Judge0 refused the submission (HTTP ${status}).${detail ? ` ${detail.slice(0, 200)}` : ""}`,
  ) as JudgeError;
  error.status = status;
  return error;
}

/** `wait=true` normally returns a finished run; poll only when it is still queued. */
async function waitFor(endpoint: JudgeEndpoint, submission: Judge0Submission): Promise<Judge0Submission> {
  if (!submission.token) return submission;
  let current = submission;
  for (let attempt = 0; attempt < 30; attempt++) {
    const status = current.status?.id;
    if (status && status !== 1 && status !== 2) return current;

    await new Promise((resolve) => setTimeout(resolve, 500));
    const response = await fetch(`${endpoint.base}/submissions/${current.token}?base64_encoded=true`, {
      headers: endpoint.headers,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 400);
      throw refusal(response.status, detail, endpoint.mode);
    }
    current = decodeSubmission((await response.json()) as Judge0Submission);
  }
  throw new Error("Judge0 is still running the submission after 15 seconds.");
}

function outputMatches(actual: string | null | undefined, expected: string) {
  // Nothing to compare against is not a pass.
  if (!expected || !expected.trim()) return false;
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
 * Best effort: keeps a copy of the run in Supabase for a signed-in user.
 * It never fails the judge response.
 */
async function saveSubmission(request: Request, body: JudgeRequestBody, result: JudgeResult) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return;

  try {
    const { createServerClient } = await import("@supabase/ssr");
    const cookieHeader = request.headers.get("cookie") ?? "";
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll: () =>
          cookieHeader
            .split(";")
            .map((part) => part.trim())
            .filter(Boolean)
            .map((part) => {
              const at = part.indexOf("=");
              return { name: part.slice(0, at), value: part.slice(at + 1) };
            }),
        setAll: () => {
          // A judge run never needs to rotate the session cookie.
        },
      },
    });

    const { data } = await supabase.auth.getUser();
    if (!data.user) return;

    await supabase.from("submissions").insert({
      user_id: data.user.id,
      problem_id: body.problem.id,
      problem_title: body.problem.title,
      source: body.problem.source,
      rating: body.problem.rating,
      language: body.language,
      code: body.code.slice(0, MAX_CODE_BYTES),
      verdict: result.verdict,
      passed_tests: result.passedTests,
      total_tests: result.totalTests,
      failed_test: result.failedTest ?? null,
      time_ms: result.timeMs,
      memory_kb: result.memoryKb,
      compile_output: result.compileOutput ?? null,
    });
  } catch {
    // Storage is a convenience: a failed insert must not change the verdict.
  }
}

export async function POST(request: Request) {
  const endpoint = judge0Endpoint();
  if (!endpoint) return jsonError(503, "not_configured", "Judge0 is not configured on the server.");

  let body: JudgeRequestBody;
  try {
    body = (await request.json()) as JudgeRequestBody;
  } catch {
    return jsonError(400, "bad_request", "The request body must be JSON.");
  }

  const { problem, language, code, mode } = body ?? ({} as JudgeRequestBody);
  if (!problem || typeof problem.id !== "string" || !Array.isArray(problem.samples)) {
    return jsonError(400, "bad_request", "A problem is required.");
  }
  if (typeof code !== "string" || !code.trim()) {
    return jsonError(400, "bad_request", "Source code is required.");
  }
  if (code.length > MAX_CODE_BYTES) {
    return jsonError(413, "too_large", "Source code is larger than 64 KB.");
  }
  if (language !== "cpp" && language !== "python" && language !== "java") {
    return jsonError(400, "bad_request", "Unknown language.");
  }

  const runMode: "samples" | "full" = mode === "full" ? "full" : "samples";
  const tests = await loadTests(problem, runMode);
  if (!tests.length) return jsonError(400, "bad_request", "This problem has no tests to run.");

  const id = languageId(language);

  // The source is the same for every test: encode it once.
  const sourceCode = encodeField(code);

  return eventStream(async (send) => {
    let ran = 0;
    let passed = 0;
    let failedTest: number | undefined;
    let verdict: Verdict = "accepted";
    let compileOutput: string | undefined;
    let timeMs = 0;
    let memoryKb = 0;
    let result: JudgeResult;
    const skipped: { test: number; reason: string }[] = [];

    try {
      for (let index = 0; index < tests.length; index++) {
        const test = tests[index];
        const stdin = encodeField(test.input);
        const expected = encodeField(test.output);
        const size = sourceCode.length + stdin.length + expected.length;

        // One test Judge0 cannot take is that test's problem, not the run's.
        if (size > MAX_SUBMISSION_BASE64) {
          skipped.push({ test: index + 1, reason: `payload is ${Math.round(size / 1_000_000)} MB` });
          continue;
        }

        send({ type: "progress", test: index + 1, total: tests.length } satisfies JudgeStreamEvent);

        let submitted: Judge0Submission;
        try {
          submitted = await submit(endpoint, {
            source_code: sourceCode,
            language_id: id,
            stdin,
            expected_output: expected,
            cpu_time_limit: problem.timeLimitSec || 1,
            wall_time_limit: Math.max(5, (problem.timeLimitSec || 1) * 3),
            memory_limit: (problem.memoryLimitMb || 256) * 1024,
            enable_per_process_and_thread_time_limit: false,
          });
        } catch (error) {
          const status = (error as JudgeError).status;
          // 400/413/422: this payload was refused, the judge itself is fine.
          if (status === 400 || status === 413 || status === 422) {
            skipped.push({ test: index + 1, reason: String((error as Error).message).slice(0, 140) });
            continue;
          }
          throw error;
        }

        const run = await waitFor(endpoint, submitted);
        ran += 1;

        timeMs = Math.max(timeMs, Math.round(Number(run.time ?? 0) * 1000));
        memoryKb = Math.max(memoryKb, Number(run.memory ?? 0));

        const statusId = run.status?.id ?? 0;

        // A judge fault is not the student's answer: stop and say what happened.
        const fault = JUDGE_FAULT_BY_STATUS[statusId];
        if (fault) throw new Error(fault);

        const outcome = VERDICT_BY_STATUS[statusId] ?? "runtime_error";

        if (outcome === "compilation_error") {
          verdict = "compilation_error";
          failedTest = ran;
          compileOutput = (run.compile_output || run.message || "Compilation failed.").slice(0, 4000);
          break;
        }

        if (outcome === "accepted" && !outputMatches(run.stdout, test.output)) {
          // Judge0 already compares, but a custom checker is not wired yet: re-check here.
          verdict = "wrong_answer";
          failedTest = ran;
          break;
        }

        if (outcome !== "accepted") {
          verdict = outcome;
          failedTest = ran;
          break;
        }

        passed += 1;
      }

      // Nothing was judged: say so instead of reporting a verdict nobody earned.
      if (!ran) {
        throw new Error(
          skipped.length
            ? `Judge0 could not run any of this problem's ${tests.length} tests (${skipped[0].reason}).`
            : "This problem has no tests to run.",
        );
      }

      if (skipped.length) {
        console.warn(`[judge] ${problem.id}: skipped ${skipped.length}/${tests.length} tests that could not be sent`);
      }

      result = {
        verdict,
        passedTests: passed,
        totalTests: ran,
        failedTest,
        timeMs,
        memoryKb,
        ...(compileOutput ? { compileOutput } : {}),
      };
    } catch (error) {
      // A refused submission, an exhausted RapidAPI quota or a judge fault: the
      // sentence from judge-endpoint.ts goes to the browser instead of a verdict.
      send({
        type: "error",
        message: error instanceof Error ? error.message : "The judge failed.",
      } satisfies JudgeStreamEvent);
      return;
    }

    send({ type: "result", result } satisfies JudgeStreamEvent);

    // Storage is best effort: the verdict is already on its way to the browser.
    await saveSubmission(request, body, result);
  });
}
