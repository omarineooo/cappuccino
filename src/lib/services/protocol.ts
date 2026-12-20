import type { ChatMessage, JudgeResult, Language, Problem, SampleTest, TopicId } from "@/lib/types";

/**
 * Wire format shared by the browser services (./judge0.ts, ./ai.ts, ./codeforces.ts)
 * and the server routes (src/app/api/*). Types only: nothing here runs in the bundle.
 */

export interface JudgeRequestBody {
  /** The server loads limits and tests from this id; it never takes them from the browser. */
  problemId: string;
  language: Language;
  code: string;
  mode: "samples" | "full";
  /** True when the run belongs in the user's history (not a placement attempt). */
  record?: boolean;
  /** Barista problems live only in the browser, so their samples travel with the run. */
  custom?: { title: string; rating: number; samples: SampleTest[]; timeLimitSec: number; memoryLimitMb: number };
}

export type JudgeStreamEvent =
  | { type: "progress"; test: number; total: number }
  | { type: "result"; result: JudgeResult }
  | { type: "error"; message: string };

export interface AiChatBody {
  action: "chat";
  context: { problem?: Problem; code?: string; language?: Language; result?: JudgeResult; locale: "en" | "ar" };
  messages: ChatMessage[];
}

export interface AiGenerateBody {
  action: "generate";
  topic: TopicId;
  rating: number;
  /** A skill of the caller's own path. The server then picks the topic itself. */
  skill?: string;
}

export interface AiHintBody {
  action: "hint";
  problemId: string;
  level: 1 | 2 | 3;
}

export interface AiPlanBody {
  action: "plan";
}

export type AiRequestBody = AiChatBody | AiGenerateBody | AiHintBody | AiPlanBody;

/** The server's estimate per topic, and the topic and difficulty to practise next. */
export interface PracticePlan {
  ratings: { topic: TopicId; rating: number; solved: number }[];
  next: { topic: TopicId; rating: number } | null;
}

export type AiStreamEvent =
  | { type: "stage"; stage: number }
  | { type: "delta"; text: string }
  | { type: "problem"; problem: Problem }
  | { type: "hint"; level: number; text: string }
  | ({ type: "plan" } & PracticePlan)
  | { type: "error"; message: string };

/** Body of a non-streamed API error response. `error` is a stable code. */
export interface ApiErrorBody {
  error: "unavailable" | "bad_request" | "too_large" | "unauthenticated" | "forbidden" | "rate_limited";
  message?: string;
}
