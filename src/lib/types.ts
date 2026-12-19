/**
 * Domain types shared by the UI and the service layer.
 * The shapes follow what the real backends will return:
 * - Problem: open-r1/codeforces dataset row (trimmed) or a Barista-generated problem.
 * - Verdict: the Judge0 status mapped to Codeforces-style verdicts.
 */

export type Language = "cpp" | "c" | "python" | "java" | "javascript" | "go" | "rust" | "kotlin" | "csharp";

export type TopicId =
  | "implementation"
  | "math"
  | "greedy"
  | "strings"
  | "sorting"
  | "binary-search"
  | "two-pointers"
  | "dp"
  | "graphs"
  | "number-theory"
  | "constructive"
  | "data-structures";

export type ProblemSource = "codeforces" | "barista";

export interface SampleTest {
  input: string;
  output: string;
}

export interface Problem {
  id: string;
  source: ProblemSource;
  title: string;
  rating: number;
  tags: TopicId[];
  timeLimitSec: number;
  memoryLimitMb: number;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  samples: SampleTest[];
  note?: string;
  /** Step-by-step idea, revealed progressively: hint → idea → approach. */
  steps: { hint: string; idea: string; approach: string };
  /** Mock-only: what the demo judge checks for. Removed once Judge0 is wired. */
  pitfall?: "overflow" | "edge" | "complexity";
  /** Original Codeforces reference, e.g. { contestId: 1850, index: "A" }. */
  origin?: { contestId: number; index: string };
  createdAt?: string;
}

export type Verdict =
  | "accepted"
  | "wrong_answer"
  | "time_limit"
  | "memory_limit"
  | "runtime_error"
  | "compilation_error";

export type MistakeKind = "understanding" | "edge_cases" | "overflow" | "complexity" | "bounds" | "syntax";

export interface JudgeResult {
  verdict: Verdict;
  passedTests: number;
  totalTests: number;
  failedTest?: number;
  timeMs: number;
  memoryKb: number;
  compileOutput?: string;
  /** Set when the server already stored this run, so it is not stored twice. */
  submissionId?: string;
  /** Set by the server on a first verified Accepted: the level it moved. */
  award?: { before: number; after: number; gained: number };
  /** Accepted, but the points wait for an answer or were not given. Set by the server. */
  proof?: SolveProof;
}

export type SolveProof =
  | { status: "question"; id: string; inputs: string[]; seconds: number }
  | { status: "unverified"; reason: "none" | "jump" | "mismatch" | "questions" };

export interface Diagnosis {
  kind: MistakeKind;
  /** i18n key prefix: diag.<kind>.title / .why / .fix */
  confidence: "likely" | "possible";
}

export interface Submission {
  id: string;
  problemId: string;
  problemTitle: string;
  source: ProblemSource;
  rating: number;
  language: Language;
  code: string;
  result: JudgeResult;
  diagnosis?: Diagnosis;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  /** Unique handle the account is known by, e.g. "omarineooo". */
  username?: string;
  email: string;
  cfHandle?: string;
  /** Rating read from Codeforces for the handle, used as the placement start. */
  cfRating?: number | null;
  /** Codeforces-style rating estimate (800–3500). Null until placement is done. */
  level: number | null;
  placedAt?: string;
  joinedAt: string;
}

/** One sign-in, newest first on the profile page. */
export interface LoginEvent {
  id: string;
  at: string;
  /** password | code | oauth */
  method: string;
  device?: string | null;
  ip?: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface ProctorEvent {
  type: "tab_hidden" | "window_blur" | "copy" | "paste" | "cut" | "context_menu" | "screenshot_key" | "fullscreen_exit";
  at: number;
}
