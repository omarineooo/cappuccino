import type { Language, LoginEvent, Submission, UserProfile, Verdict } from "@/lib/types";

/** Row shapes as PostgREST returns them (snake_case, see supabase/schema.sql). */

export interface ProfileRow {
  id: string;
  username: string | null;
  name: string | null;
  email: string | null;
  cf_handle: string | null;
  cf_rating: number | null;
  level: number | null;
  placed_at: string | null;
  created_at: string | null;
}

export interface SubmissionRow {
  id: string;
  problem_id: string;
  problem_title: string;
  source: string | null;
  rating: number | null;
  language: string | null;
  verdict: string | null;
  passed_tests: number | null;
  total_tests: number | null;
  failed_test: number | null;
  time_ms: number | null;
  memory_kb: number | null;
  code: string | null;
  created_at: string | null;
}

export interface LoginEventRow {
  id: number | string;
  occurred_at: string;
  method: string | null;
  device: string | null;
  ip: string | null;
}

export function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    name: row.name ?? "",
    username: row.username ?? undefined,
    email: row.email ?? "",
    cfHandle: row.cf_handle ?? undefined,
    cfRating: row.cf_rating,
    level: row.level,
    placedAt: row.placed_at ?? undefined,
    joinedAt: row.created_at ?? new Date().toISOString(),
  };
}

/** Used before the profile row exists (or if the trigger was never installed). */
export function mapUserFallback(user: {
  id: string;
  email?: string | null;
  created_at?: string;
  user_metadata?: Record<string, unknown> | null;
}): UserProfile {
  const meta = user.user_metadata ?? {};
  const name = typeof meta.name === "string" ? meta.name : "";
  const username = typeof meta.username === "string" ? meta.username : undefined;
  const cfHandle = typeof meta.cf_handle === "string" ? meta.cf_handle : undefined;
  return {
    id: user.id,
    name: name || (user.email ?? "").split("@")[0] || "",
    username,
    email: user.email ?? "",
    cfHandle,
    level: null,
    joinedAt: user.created_at ?? new Date().toISOString(),
  };
}

const VERDICTS: Verdict[] = [
  "accepted",
  "wrong_answer",
  "time_limit",
  "memory_limit",
  "runtime_error",
  "compilation_error",
];

const LANGUAGES: Language[] = ["cpp", "c", "python", "java", "javascript", "go", "rust", "kotlin", "csharp"];

export function mapSubmissionRow(row: SubmissionRow): Submission {
  const verdict = VERDICTS.includes(row.verdict as Verdict) ? (row.verdict as Verdict) : "wrong_answer";
  return {
    id: row.id,
    problemId: row.problem_id,
    problemTitle: row.problem_title,
    source: row.source === "barista" ? "barista" : "codeforces",
    rating: row.rating ?? 0,
    language: LANGUAGES.includes(row.language as Language) ? (row.language as Language) : "cpp",
    code: row.code ?? "",
    result: {
      verdict,
      passedTests: row.passed_tests ?? 0,
      totalTests: row.total_tests ?? 0,
      failedTest: row.failed_test ?? undefined,
      timeMs: row.time_ms ?? 0,
      memoryKb: row.memory_kb ?? 0,
    },
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

export function mapLoginRow(row: LoginEventRow): LoginEvent {
  return {
    id: String(row.id),
    at: row.occurred_at,
    method: row.method ?? "password",
    device: row.device,
    ip: row.ip,
  };
}
