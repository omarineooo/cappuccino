"use client";

import { getSupabase } from "@/lib/supabase/client";
import type { Problem, SampleTest, TopicId } from "@/lib/types";
import type { ProblemQuery, ProblemService } from "../contracts";

/**
 * The archive in Supabase, written by scripts/import-problems.mjs.
 * The table is public-readable (policy "problems: read all"), so the anon key
 * is enough: no service role and no secret ever reaches this file.
 *
 * The list query asks for the columns the list page draws and leaves the long
 * ones (statement, steps) to get(id), so 1,500 rows never travel as documents.
 */

interface ProblemRow {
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
  steps: unknown;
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

/** Everything the list page needs; statement and steps stay out of it. */
const LIST_COLUMNS =
  "id, source, title, rating, tags, time_limit_sec, memory_limit_mb, input_format, output_format, samples, note, origin, created_at";
const FULL_COLUMNS = `id, source, title, rating, tags, time_limit_sec, memory_limit_mb, statement, input_format, output_format, samples, note, steps, origin, created_at`;

const DEFAULT_LIMIT = 60;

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

/** `%` and `_` are wildcards in LIKE: a search for them must stay literal. */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function requireClient() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured");
  return sb;
}

export const supabaseProblems: ProblemService = {
  async list(query: ProblemQuery = {}) {
    const sb = requireClient();
    const limit = Math.max(1, query.limit ?? DEFAULT_LIMIT);
    const offset = Math.max(0, query.offset ?? 0);

    let request = sb
      .from("problems")
      .select(LIST_COLUMNS)
      .order("rating", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);

    if (typeof query.minRating === "number") request = request.gte("rating", query.minRating);
    if (typeof query.maxRating === "number") request = request.lte("rating", query.maxRating);
    if (query.topics?.length) request = request.overlaps("tags", query.topics);
    if (query.search?.trim()) request = request.ilike("title", `%${escapeLike(query.search.trim())}%`);

    const { data, error } = await request;
    if (error) throw new Error(error.message);
    return ((data ?? []) as ProblemRow[]).map(mapProblemRow);
  },

  async get(id) {
    const sb = requireClient();
    const { data, error } = await sb.from("problems").select(FULL_COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapProblemRow(data as ProblemRow) : undefined;
  },

  /** The real total for the count line: same filters, no rows. */
  async count(query: ProblemQuery = {}) {
    const sb = requireClient();

    let request = sb.from("problems").select("id", { count: "exact", head: true });
    if (typeof query.minRating === "number") request = request.gte("rating", query.minRating);
    if (typeof query.maxRating === "number") request = request.lte("rating", query.maxRating);
    if (query.topics?.length) request = request.overlaps("tags", query.topics);
    if (query.search?.trim()) request = request.ilike("title", `%${escapeLike(query.search.trim())}%`);

    const { count, error } = await request;
    if (error) throw new Error(error.message);
    return count ?? 0;
  },
};
