import type { AiService, AuthService, CodeforcesService, JudgeService, ProblemService } from "./contracts";
import { mockAi, mockAuth, mockCodeforces, mockJudge, mockProblems } from "./mock";

/**
 * Single switchboard for every backend.
 * To connect a real service, implement its contract in this folder
 * (e.g. ./judge0.ts) and replace the mock here.
 */
export const services: {
  auth: AuthService;
  problems: ProblemService;
  judge: JudgeService;
  codeforces: CodeforcesService;
  ai: AiService;
} = {
  auth: mockAuth,
  problems: mockProblems,
  judge: mockJudge,
  codeforces: mockCodeforces,
  ai: mockAi,
};

export const IS_DEMO = true;

export type * from "./contracts";
