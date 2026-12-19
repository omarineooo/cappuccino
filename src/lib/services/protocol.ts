import type { ChatMessage, JudgeResult, Language, Problem, TopicId } from "@/lib/types";

/**
 * Wire format shared by the browser services (./judge0.ts, ./ai.ts, ./codeforces.ts)
 * and the server routes (src/app/api/*). Types only: nothing here runs in the bundle.
 */

export interface JudgeRequestBody {
  problem: Problem;
  language: Language;
  code: string;
  mode: "samples" | "full";
}

export type JudgeStreamEvent =
  | { type: "progress"; test: number; total: number }
  | { type: "result"; result: JudgeResult }
  | { type: "error"; message: string };

export interface AiChatBody {
  action: "chat";
  context: { problem?: Problem; code?: string; result?: JudgeResult; locale: "en" | "ar" };
  messages: ChatMessage[];
}

export interface AiGenerateBody {
  action: "generate";
  topic: TopicId;
  rating: number;
}

export type AiRequestBody = AiChatBody | AiGenerateBody;

export type AiStreamEvent =
  | { type: "stage"; stage: number }
  | { type: "delta"; text: string }
  | { type: "problem"; problem: Problem }
  | { type: "error"; message: string };

export interface CodeforcesInfo {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
}

/** Body of a non-streamed API error response. `error` is a stable code. */
export interface ApiErrorBody {
  error: "not_configured" | "bad_request" | "too_large" | "not_found" | "upstream" | "server";
  message?: string;
}
