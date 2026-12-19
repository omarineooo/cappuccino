import type { Language } from "@/lib/types";
import { describeJudgeFailure, judge0Endpoint, type JudgeEndpoint } from "./judge0-endpoint.ts";
import { PublicError } from "./public-error.ts";

/**
 * Runs one program on one input. Server only. Used by /api/judge for students'
 * code and by ai/factory.ts for code a model wrote: both are untrusted and run in
 * the same sandbox. Which Judge0 answers is decided in judge0-endpoint.ts.
 */

/** Base64 ceiling for one submission. A test over it is skipped, never sent. */
const MAX_SUBMISSION_BASE64 = 8_000_000;

/** Judge0's own default ceilings: it answers 422 to anything above them. */
const MAX_WALL_SEC = 20;
const MAX_MEMORY_KB = 512_000;

/** Judge0 CE language ids; override with JUDGE0_LANG_CPP / _PYTHON / _JAVA. */
export const DEFAULT_LANGUAGE_IDS: Record<Language, number> = {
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

export interface Judge0Submission {
  token?: string;
  stdout?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id: number; description?: string };
}

function languageId(language: Language): number {
  const override = Number(process.env[`JUDGE0_LANG_${language.toUpperCase()}`]);
  return Number.isInteger(override) && override > 0 ? override : DEFAULT_LANGUAGE_IDS[language];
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

/** Judge0's own words, key names and addresses go to the log; a student gets a plain sentence. */
function refusal(status: number, body: string, endpoint: JudgeEndpoint): JudgeRefusal {
  console.error(`[judge] HTTP ${status}`, describeJudgeFailure(status, body.slice(0, 400), endpoint.mode) ?? body.slice(0, 200));
  const error = new PublicError(
    status === 429 || status === 503
      ? "The judge is busy right now. Wait a few seconds and submit again."
      : `The judge is not available right now (HTTP ${status}). Your code did not cause this.`,
  ) as JudgeRefusal;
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

/**
 * Strips trailing spaces and tabs from one line, in linear time. A regex such as
 * /[ \t]+$/ backtracks quadratically when a line holds a long run of spaces that
 * does not reach the line end (e.g. "   \f"), so a submission printing one huge
 * padded line could freeze the whole (single-process) server. This never does.
 */
function trimLineEnd(line: string): string {
  let end = line.length;
  while (end > 0) {
    const code = line.charCodeAt(end - 1);
    if (code !== 32 && code !== 9) break; // space, tab
    end -= 1;
  }
  return end === line.length ? line : line.slice(0, end);
}

export function outputMatches(actual: string | null | undefined, expected: string) {
  if (!expected.trim()) return false;
  // Per-line trailing-space trim, then .trim() for the ends (it also drops the
  // leading/trailing blank lines the old /\n+$/ removed, with no backtracking).
  const normalize = (text: string) =>
    text
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map(trimLineEnd)
      .join("\n")
      .trim();
  return normalize(actual ?? "") === normalize(expected);
}

export interface RunRequest {
  code: string;
  language: Language;
  stdin: string;
  expected?: string;
  timeLimitSec: number;
  memoryLimitMb: number;
}

/** Null when Judge0 refused this input (too large or malformed); the judge itself is fine. */
export async function runCode(request: RunRequest, deadline: number): Promise<Judge0Submission | null> {
  const endpoint = judge0Endpoint();
  if (!endpoint) throw new Error("Judge0 is not configured.");
  const body = {
    source_code: toBase64(request.code),
    language_id: languageId(request.language),
    stdin: toBase64(request.stdin),
    ...(request.expected == null ? {} : { expected_output: toBase64(request.expected) }),
    cpu_time_limit: request.timeLimitSec,
    wall_time_limit: Math.min(MAX_WALL_SEC, Math.max(5, request.timeLimitSec * 3)),
    memory_limit: Math.min(MAX_MEMORY_KB, request.memoryLimitMb * 1024),
    enable_per_process_and_thread_time_limit: false,
    enable_per_process_and_thread_memory_limit: false,
    enable_network: false,
    number_of_runs: 1,
  };
  if (body.source_code.length + body.stdin.length + (body.expected_output?.length ?? 0) > MAX_SUBMISSION_BASE64) return null;
  try {
    return await waitFor(endpoint, await submit(endpoint, body), deadline);
  } catch (error) {
    const status = (error as JudgeRefusal).status;
    if (status === 400 || status === 413 || status === 422) return null;
    throw error;
  }
}

/** Maps in order with at most `width` running at once. */
export async function inParallel<T, R>(items: T[], width: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(width, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]);
      }
    }),
  );
  return results;
}
