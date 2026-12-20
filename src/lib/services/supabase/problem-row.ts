import type { Problem, SampleTest, TopicId } from "@/lib/types";

/** A `problems` row and its mapping to the app's Problem. No "use client": the server uses it too. */

export interface ProblemRow {
  id: string;
  source: string | null;
  title: string | null;
  rating: number | null;
  tags: string[] | null;
  time_limit_sec: number | null;
  memory_limit_mb: number | null;
  statement: string | null;
  input_format: string | null;
  output_format: string | null;
  samples: unknown;
  note: string | null;
  /** Absent from list() rows, and from get() since the column was revoked. */
  steps?: unknown;
  origin: unknown;
  created_at: string | null;
}

const TOPIC_IDS: TopicId[] = [
  "implementation",
  "math",
  "greedy",
  "strings",
  "sorting",
  "binary-search",
  "two-pointers",
  "dp",
  "graphs",
  "number-theory",
  "constructive",
  "data-structures",
];

const TOPIC_SET = new Set<string>(TOPIC_IDS);

function mapSamples(value: unknown): SampleTest[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((s): s is { input?: unknown; output?: unknown } => !!s && typeof s === "object")
    .map((s) => ({
      input: typeof s.input === "string" ? s.input : "",
      output: typeof s.output === "string" ? s.output : "",
    }));
}

function mapSteps(value: unknown) {
  const steps = (value ?? {}) as { hint?: unknown; idea?: unknown; approach?: unknown };
  return {
    hint: typeof steps.hint === "string" ? steps.hint : "",
    idea: typeof steps.idea === "string" ? steps.idea : "",
    approach: typeof steps.approach === "string" ? steps.approach : "",
  };
}

function mapOrigin(value: unknown): Problem["origin"] {
  if (!value || typeof value !== "object") return undefined;
  const origin = value as { contestId?: unknown; index?: unknown };
  if (typeof origin.contestId !== "number" || typeof origin.index !== "string") return undefined;
  return { contestId: origin.contestId, index: origin.index };
}

/** Row -> the app's Problem type. One place, used by both list and get. */
export function mapProblemRow(row: ProblemRow): Problem {
  return {
    id: row.id,
    source: row.source === "barista" ? "barista" : "codeforces",
    title: row.title ?? "",
    // An unrated problem sorts to the bottom of the archive rather than breaking the UI.
    rating: row.rating ?? 0,
    tags: (row.tags ?? []).filter((tag): tag is TopicId => TOPIC_SET.has(tag)),
    timeLimitSec: row.time_limit_sec ?? 1,
    memoryLimitMb: row.memory_limit_mb ?? 256,
    statement: row.statement ?? "",
    inputFormat: row.input_format ?? "",
    outputFormat: row.output_format ?? "",
    samples: mapSamples(row.samples),
    note: row.note ?? undefined,
    steps: mapSteps(row.steps),
    origin: mapOrigin(row.origin),
    createdAt: row.created_at ?? undefined,
  };
}
