"use client";

import { getSupabase } from "@/lib/supabase/client";
import type { ProblemQuery, ProblemService } from "../contracts";
import { mapProblemRow, type ProblemRow } from "./problem-row";

export { mapProblemRow };

/**
 * The archive in Supabase, written by scripts/import-problems.mjs.
 * Signed-in students may read it (policy "problems: read all"), so the anon key
 * and their session are enough: no service role and no secret ever reaches this file.
 *
 * The list query asks for the columns the list page draws and leaves the long
 * statement to get(id), so 1,500 rows never travel as documents. `steps` travels
 * on neither: hints are served one at a time by POST /api/ai.
 */

/** Everything the list page needs; statement and steps stay out of it. */
const LIST_COLUMNS =
  "id, source, title, rating, tags, time_limit_sec, memory_limit_mb, input_format, output_format, samples, note, origin, created_at";
/**
 * Everything except `steps`: the hints are read only through POST /api/ai, which
 * counts the level first. The column is revoked for signed-in students in
 * supabase/schema.sql, so asking for it here would fail the whole query.
 */
const FULL_COLUMNS = `id, source, title, rating, tags, time_limit_sec, memory_limit_mb, statement, input_format, output_format, samples, note, origin, created_at`;

const DEFAULT_LIMIT = 60;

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
      .neq("source", "barista") // those live on the Barista page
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

    let request = sb.from("problems").select("id", { count: "exact", head: true }).neq("source", "barista");
    if (typeof query.minRating === "number") request = request.gte("rating", query.minRating);
    if (typeof query.maxRating === "number") request = request.lte("rating", query.maxRating);
    if (query.topics?.length) request = request.overlaps("tags", query.topics);
    if (query.search?.trim()) request = request.ilike("title", `%${escapeLike(query.search.trim())}%`);

    const { count, error } = await request;
    if (error) throw new Error(error.message);
    return count ?? 0;
  },
};
