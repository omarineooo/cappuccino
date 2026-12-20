import type { AiService, AuthService, CodeforcesService, JudgeService, ProblemService, ProfileService } from "./contracts";
import { mockAi, mockAuth, mockJudge, mockProblems, mockProfile } from "./mock";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { supabaseAuth } from "./supabase/auth";
import { supabaseProfile } from "./supabase/profile";
import { supabaseProblems } from "./supabase/problems";
import { liveCodeforces } from "./codeforces";
import { judge0Judge } from "./judge0";
import { liveAi } from "./ai";
import { backendConfig } from "./config";

/**
 * Single switchboard for every backend.
 * To connect a real service, implement its contract in this folder
 * (e.g. ./judge0.ts) and replace the mock here.
 *
 * Auth and the profile already have real implementations: they switch on
 * automatically as soon as NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local. Without them the app
 * keeps running on the browser demo.
 */
export const services: {
  auth: AuthService;
  profile: ProfileService;
  problems: ProblemService;
  judge: JudgeService;
  codeforces: CodeforcesService;
  ai: AiService;
} = {
  auth: isSupabaseConfigured ? supabaseAuth : mockAuth,
  profile: isSupabaseConfigured ? supabaseProfile : mockProfile,
  problems: isSupabaseConfigured ? supabaseProblems : mockProblems,
  judge: backendConfig.judge0 ? judge0Judge : mockJudge,
  codeforces: liveCodeforces,
  ai: backendConfig.ai ? liveAi : mockAi,
};

export const IS_DEMO = !isSupabaseConfigured;

export type * from "./contracts";
export { AuthError, toAuthError, type AuthErrorCode } from "./errors";
