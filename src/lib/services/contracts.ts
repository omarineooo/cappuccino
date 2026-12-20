import type {
  ChatMessage,
  JudgeResult,
  Language,
  LoginEvent,
  Problem,
  Submission,
  TopicId,
  UserProfile,
} from "@/lib/types";
import type { PracticePlan } from "./protocol";

/**
 * Service contracts. The UI only talks to these interfaces.
 * Each service has a mock (./mock) and, once connected, a real implementation
 * swapped in ./index.ts — no UI changes needed.
 *
 *  AuthService       → Supabase Auth (./supabase/auth.ts)
 *  ProfileService    → Supabase profiles / submissions / login_events
 *  ProblemService    → Supabase tables imported from open-r1/codeforces
 *  JudgeService      → Judge0 (self-hosted) + dataset checker for multi-answer problems
 *  CodeforcesService → https://codeforces.com/api (user.info, user.status), cached in Supabase
 *  AiService         → Barista model (hosted LLM API now, our own model later)
 */

export interface SignUpInput {
  name: string;
  /** Unique account handle, already lowercased and validated by the form. */
  username: string;
  email: string;
  password: string;
  cfHandle?: string;
}

/**
 * Sign-up is two steps when the backend confirms emails: the account exists but
 * has no session until the 6-digit code is entered.
 */
/** Sign-in providers offered next to email. */
export type OAuthProvider = "google" | "github";

export type SignUpResult = { status: "verify"; email: string } | { status: "signed_in"; user: UserProfile };

export interface AuthService {
  /** True when accounts live in a real backend instead of the browser demo. */
  readonly isLive: boolean;
  /** True when sign-up needs the emailed 6-digit code step. */
  readonly requiresEmailCode: boolean;
  signIn(email: string, password: string): Promise<UserProfile>;
  signUp(input: SignUpInput): Promise<SignUpResult>;
  /**
   * Verifies the 6-digit code sent to the email after sign-up. `password` is the one
   * typed in the form: it replaces a stranger's when they registered the address first.
   */
  verifySignUpCode(email: string, code: string, password: string): Promise<UserProfile>;
  /** Sends a fresh code to the pending sign-up. */
  resendSignUpCode(email: string): Promise<void>;
  /**
   * Passwordless sign-in: emails a 6-digit code to an existing account.
   * Returns the code itself only in demo mode, where no email can be sent.
   */
  sendSignInCode(email: string): Promise<{ demoCode?: string }>;
  /** Signs in with the code from sendSignInCode. */
  verifySignInCode(email: string, code: string): Promise<UserProfile>;
  /** Leaves for the provider's consent page; the browser returns to /auth/callback. */
  signInWithProvider(provider: OAuthProvider, next?: string): Promise<void>;
  /** False when the username is taken or does not fit the rules. */
  isUsernameAvailable(username: string): Promise<boolean>;
  /** The signed-in user, when a session survives a reload. Null otherwise. */
  currentUser(): Promise<UserProfile | null>;
  /**
   * Sets a new password. The current one is verified first, so someone who
   * finds an open session cannot change it. Throws AuthError on a wrong
   * current password or a rejected new one.
   */
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface ProfileData {
  profile: UserProfile;
  submissions: Submission[];
  logins: LoginEvent[];
}

export interface ProfileService {
  /** Null when there is no backend or nobody is signed in. */
  load(): Promise<ProfileData | null>;
  /** Best effort: silently does nothing without a session. */
  saveSubmission(sub: Submission): Promise<void>;
  /** Stores the placement level on the account, so it follows the user. */
  /** Returns the level the server accepted, which can be lower. Null when nothing was stored. */
  saveLevel(level: number): Promise<number | null>;
  /** Renames the account (display name only, never the username). */
  updateName(name: string): Promise<boolean>;
  /** Stores the Codeforces handle and rating. False when nothing was written. */
  saveCodeforces(handle: string, rating: number | null): Promise<boolean>;
  /** Closes a problem for this account after an anti-cheat violation. Never undone from a browser. */
  lockProblem(problemId: string, reason: string): Promise<void>;
  /** Problem ids closed for this account (empty without a backend). */
  loadLocks(): Promise<string[]>;
  /** Barista problems of this account, newest first (empty without a backend). */
  loadBrewed(): Promise<Problem[]>;
}

export interface ProblemQuery {
  minRating?: number;
  maxRating?: number;
  topics?: TopicId[];
  search?: string;
  /** Optional: only used when a backend can filter by the user's own progress. */
  status?: "all" | "solved" | "tried" | "todo";
  /** Optional paging; a backend that ignores them still returns a full list. */
  limit?: number;
  offset?: number;
}

export interface ProblemService {
  list(query?: ProblemQuery): Promise<Problem[]>;
  get(id: string): Promise<Problem | undefined>;
  /** Optional: the real total for a query, so the count line is not just the page size. */
  count?(query?: ProblemQuery): Promise<number>;
}

export interface JudgeRequest {
  problem: Problem;
  language: Language;
  code: string;
  /** "samples" runs only the statement samples; "full" runs every test. */
  mode: "samples" | "full";
  /** True when the run belongs in the user's history. Placement attempts do not. */
  record?: boolean;
}

export interface JudgeService {
  /** Calls onProgress(testIndex) while tests run, then resolves with the verdict. */
  judge(req: JudgeRequest, onProgress?: (test: number, total: number) => void): Promise<JudgeResult>;
}

/** A real Codeforces account, as read from the public API. */
export interface CodeforcesUser {
  /** Canonical spelling of the handle, as Codeforces writes it. */
  handle: string;
  /** Null when the handle has never been rated. */
  rating: number | null;
}

/** Why a handle could not be used, so the form can say the right thing. */
export type CodeforcesLookup =
  | { status: "found"; user: CodeforcesUser }
  | { status: "not-found" }
  | { status: "error" };

export interface CodeforcesService {
  /** Returns the current rating or null when the handle has no rated contests. */
  getRating(handle: string): Promise<number | null>;
  /** Null when no Codeforces account has that handle, or the call failed. */
  lookup(handle: string): Promise<CodeforcesUser | null>;
  /** The same lookup, but it says whether the handle is wrong or the call failed. */
  resolve(handle: string): Promise<CodeforcesLookup>;
}

export interface GenerateRequest {
  topic: TopicId;
  rating: number;
  /** A skill of the student's path: the problem then comes from a real task of their field. */
  skill?: string;
}

export interface AiService {
  /** Barista: creates a private problem with statement, samples and verified tests. */
  generateProblem(req: GenerateRequest, onStage?: (stage: number) => void): Promise<Problem>;
  /** Streams an answer token by token. */
  chat(
    context: { problem?: Problem; code?: string; language?: Language; result?: JudgeResult; locale: "en" | "ar" },
    history: ChatMessage[],
    signal?: AbortSignal,
  ): AsyncGenerator<string>;
  /** Opens the next graded hint (1 to 3). Hints are counted and lower the rating reward. */
  hint(problem: Problem, level: 1 | 2 | 3): Promise<string>;
  /** Topic ratings and what to practise next. Null when there is no backend. */
  plan(): Promise<PracticePlan | null>;
}
