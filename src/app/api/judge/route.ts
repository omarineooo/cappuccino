import { eventStream, jsonError } from "@/lib/server/sse";
import type { JudgeRequestBody, JudgeStreamEvent } from "@/lib/services/protocol";
import type { JudgeResult, Language, Problem, Verdict } from "@/lib/types";

/**
 * POST /api/judge - runs a submission on Judge0 and streams progress back.
 *
 * Request  : JudgeRequestBody (see src/lib/services/protocol.ts)
 * Response : text/event-stream of JudgeStreamEvent
 *            { type: "progress", test, total }  … one per test, then
 *            { type: "result", result: JudgeResult }   or { type: "error", message }
 *
 * The browser never sees JUDGE0_URL or JUDGE0_AUTH_TOKEN.
 */

export const maxDuration = 60;

const MAX_CODE_BYTES = 64_000;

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
  13: "runtime_error", // internal error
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

/**
 * Full runs use the hidden tests stored in Supabase when they exist; otherwise
 * every run judges the statement samples (the dataset import is a separate step).
 */
async function loadTests(problem: Problem, mode: "samples" | "full"): Promise<TestCase[]> {
  if (mode === "full") {
    const hidden = await hiddenTests(problem.id);
    if (hidden.length) return hidden;
  }
  return problem.samples.map((s) => ({ input: s.input, output: s.output }));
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

async function submit(base: string, token: string | undefined, payload: Record<string, unknown>): Promise<Judge0Submission> {
  const response = await fetch(`${base}/submissions?base64_encoded=false&wait=true`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { "X-Auth-Token": token } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    throw new Error(`Judge0 refused the submission (HTTP ${response.status}).${detail ? ` ${detail}` : ""}`);
  }
  return (await response.json()) as Judge0Submission;
}

/** `wait=true` normally returns a finished run; poll only when it is still queued. */
async function waitFor(base: string, token: string | undefined, submission: Judge0Submission): Promise<Judge0Submission> {
  if (!submission.token) return submission;
  let current = submission;
  for (let attempt = 0; attempt < 30; attempt++) {
    const status = current.status?.id;
    if (status && status !== 1 && status !== 2) return current;

    await new Promise((resolve) => setTimeout(resolve, 500));
    const response = await fetch(`${base}/submissions/${current.token}?base64_encoded=false`, {
      headers: token ? { "X-Auth-Token": token } : undefined,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Judge0 status check failed (HTTP ${response.status}).`);
    current = (await response.json()) as Judge0Submission;
  }
  throw new Error("Judge0 is still running the submission after 15 seconds.");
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
  const base = judge0Url();
  if (!base) return jsonError(503, "not_configured", "Judge0 is not configured on the server.");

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

  const token = judge0Token();
  const id = languageId(language);

  return eventStream(async (send) => {
    let passed = 0;
    let failedTest: number | undefined;
    let verdict: Verdict = "accepted";
    let compileOutput: string | undefined;
    let timeMs = 0;
    let memoryKb = 0;

    for (let index = 0; index < tests.length; index++) {
      const test = index + 1;
      send({ type: "progress", test, total: tests.length } satisfies JudgeStreamEvent);

      const submitted = await submit(base, token, {
        source_code: code,
        language_id: id,
        stdin: tests[index].input,
        expected_output: tests[index].output,
        cpu_time_limit: problem.timeLimitSec || 1,
        wall_time_limit: Math.max(5, (problem.timeLimitSec || 1) * 3),
        memory_limit: (problem.memoryLimitMb || 256) * 1024,
        enable_per_process_and_thread_time_limit: false,
      });
      const run = await waitFor(base, token, submitted);

      timeMs = Math.max(timeMs, Math.round(Number(run.time ?? 0) * 1000));
      memoryKb = Math.max(memoryKb, Number(run.memory ?? 0));

      const statusId = run.status?.id ?? 0;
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
      timeMs,
      memoryKb,
      ...(compileOutput ? { compileOutput } : {}),
    };

    send({ type: "result", result } satisfies JudgeStreamEvent);

    // Storage is best effort: the verdict is already on its way to the browser.
    await saveSubmission(request, body, result);
  });
}
