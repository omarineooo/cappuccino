import type { TopicId } from "@/lib/types";

/**
 * "My path": a student's field, the fine skills inside it, and how well each one goes.
 * Types shared by the browser and the server. The catalogue of fields is in
 * data/fields.ts; everything a level depends on is decided in server/path.
 */

export interface Localized {
  en: string;
  ar: string;
}

/** new = never tried. The others come from judged runs, never from a model's opinion. */
export type SkillState = "new" | "weak" | "steady" | "strong";

export interface SkillView {
  id: string;
  name: Localized;
  /** The contest topic this skill trains. */
  topic: TopicId;
  state: SkillState;
  /** Estimated rating in this skill. Null before the first try. */
  level: number | null;
  tried: number;
  solved: number;
  /** Wrong runs and hints opened, over all problems of this skill. */
  wrong: number;
  hints: number;
}

export interface PathProblem {
  id: string;
  title: string;
  rating: number;
  skill: string;
  solved: boolean;
}

export interface PathView {
  field: string;
  /** Null when the student wrote their own focus. */
  focus: string | null;
  title: Localized;
  skills: SkillView[];
  /** weak = repair it, new = not seen yet, stretch = one step harder. */
  next: { skill: string; rating: number; reason: "weak" | "new" | "stretch" };
  /** Newest first. */
  problems: PathProblem[];
}

export interface PathState {
  path: PathView | null;
  /** Barista problems left today, of `perDay`. */
  left: number;
  perDay: number;
  /** Self-written focuses this account can still have mapped. */
  customLeft: number;
}

export interface PathLink {
  title: string;
  url: string;
  /** read = article or book, practice = exercises, project = code to build or study. */
  kind: "read" | "practice" | "project";
  note?: string;
}

export const CUSTOM_MIN = 3;
export const CUSTOM_MAX = 120;
