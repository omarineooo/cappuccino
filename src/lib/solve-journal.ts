import type { Language } from "@/lib/types";

/**
 * What the editor tells the server while a student types. Shared types only.
 *
 *  [from, to, text]  characters from..to were replaced by text
 *  { l }             another language was chosen
 *  { r: 1 }          the code was reset to the starter
 */
export type JournalOp = [from: number, to: number, text: string] | { l: Language } | { r: 1 };

export type SolveRequestBody =
  | { action: "start"; problemId: string; language: Language; fresh?: boolean }
  | { action: "type"; problemId: string; sid: string; seq: number; ops: JournalOp[] }
  | { action: "answer"; problemId: string; id: string; answers: string[] };

export const MAX_OPS = 500;
