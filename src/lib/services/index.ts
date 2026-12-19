import type { AiService, AuthService, CodeforcesService, JudgeService, ProblemService } from "./contracts";
import { mockAi, mockAuth, mockCodeforces, mockJudge, mockProblems } from "./mock";
import { backendConfig } from "./config";
import { supabaseAuth, supabaseProblems } from "./supabase";
import { judge0Judge } from "./judge0";
import { aiService } from "./ai";
import { codeforcesService } from "./codeforces";

/**
 * Single switchboard for every backend.
 *
 * Each service picks its real implementation when its keys are present in
 * .env.local and falls back to the mock when they are not - so an empty
 * .env.local runs the app exactly as it ran before the backend existed.
 *
 *   AuthService       → Supabase Auth            NEXT_PUBLIC_SUPABASE_URL + _ANON_KEY
 *   ProblemService    → Supabase `problems`      same two keys
 *   JudgeService      → /api/judge → Judge0      JUDGE0_URL
 *   CodeforcesService → /api/codeforces          CODEFORCES_API_KEY or NEXT_PUBLIC_CODEFORCES_ENABLED=1
 *   AiService         → /api/ai → hosted model   AI_API_KEY
 *
 * The keys themselves are server-only; config.ts only sees the booleans that
 * next.config.ts derives from them.
 */
export const services: {
  auth: AuthService;
  problems: ProblemService;
  judge: JudgeService;
  codeforces: CodeforcesService;
  ai: AiService;
} = {
  auth: backendConfig.supabase ? supabaseAuth : mockAuth,
  problems: backendConfig.supabase ? supabaseProblems : mockProblems,
  judge: backendConfig.judge0 ? judge0Judge : mockJudge,
  codeforces: backendConfig.codeforces ? codeforcesService : mockCodeforces,
  ai: backendConfig.ai ? aiService : mockAi,
};

/** True only when every backend is still a mock. */
export const IS_DEMO = !(backendConfig.supabase || backendConfig.judge0 || backendConfig.ai || backendConfig.codeforces);

export type * from "./contracts";
