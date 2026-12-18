import type { TopicId } from "@/lib/types";

/** Topic ids match Codeforces tag names so the real dataset maps 1:1. */
export const TOPICS: { id: TopicId; cfTag: string }[] = [
  { id: "implementation", cfTag: "implementation" },
  { id: "math", cfTag: "math" },
  { id: "greedy", cfTag: "greedy" },
  { id: "strings", cfTag: "strings" },
  { id: "sorting", cfTag: "sortings" },
  { id: "binary-search", cfTag: "binary search" },
  { id: "two-pointers", cfTag: "two pointers" },
  { id: "dp", cfTag: "dp" },
  { id: "graphs", cfTag: "graphs" },
  { id: "number-theory", cfTag: "number theory" },
  { id: "constructive", cfTag: "constructive algorithms" },
  { id: "data-structures", cfTag: "data structures" },
];

export const RATING_MIN = 800;
export const RATING_MAX = 2000;
