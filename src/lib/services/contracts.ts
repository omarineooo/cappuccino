import type {
  ChatMessage,
  JudgeResult,
  Language,
  Problem,
  TopicId,
  UserProfile,
} from "@/lib/types";

/**
 * Service contracts. The UI only talks to these interfaces.
 * Today every service is a mock (./mock). Later each one gets a real
 * implementation and is swapped in ./index.ts — no UI changes needed.
 *
 *  AuthService       → Supabase Auth
 *  ProblemService    → Supabase tables imported from open-r1/codeforces
 *  JudgeService      → Judge0 (self-hosted) + dataset checker for multi-answer problems
 *  CodeforcesService → https://codeforces.com/api (user.info, user.status), cached in Supabase
 *  AiService         → Barista model (hosted LLM API now, our own model later)
 */

export interface AuthService {
  signIn(email: string, password: string): Promise<UserProfile>;
  signUp(input: { name: string; email: string; password: string; cfHandle?: string }): Promise<UserProfile>;
  signOut(): Promise<void>;
}

export interface ProblemQuery {
  minRating?: number;
  maxRating?: number;
  topics?: TopicId[];
  search?: string;
}

export interface ProblemService {
  list(query?: ProblemQuery): Promise<Problem[]>;
  get(id: string): Promise<Problem | undefined>;
}

export interface JudgeRequest {
  problem: Problem;
  language: Language;
  code: string;
  /** "samples" runs only the statement samples; "full" runs every test. */
  mode: "samples" | "full";
}

export interface JudgeService {
  /** Calls onProgress(testIndex) while tests run, then resolves with the verdict. */
  judge(req: JudgeRequest, onProgress?: (test: number, total: number) => void): Promise<JudgeResult>;
}

export interface CodeforcesService {
  /** Returns the current rating or null when the handle has no rated contests. */
  getRating(handle: string): Promise<number | null>;
}

export interface GenerateRequest {
  topic: TopicId;
  rating: number;
}

export interface AiService {
  /** Barista: creates a private problem with statement, samples and verified tests. */
  generateProblem(req: GenerateRequest, onStage?: (stage: number) => void): Promise<Problem>;
  /** Streams an answer token by token. */
  chat(
    context: { problem?: Problem; code?: string; result?: JudgeResult; locale: "en" | "ar" },
    history: ChatMessage[],
  ): AsyncGenerator<string>;
}
