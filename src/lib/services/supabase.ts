import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { AuthService, ProblemQuery, ProblemService } from "./contracts";
import type { Problem, TopicId, UserProfile } from "@/lib/types";
import { mockProblems } from "./mock";

/**
 * Real Supabase services.
 *
 * Auth runs in the browser with the public anon key (that is what the key is
 * for) and stores the session in cookies, so middleware.ts can refresh it and
 * guard the (app) routes. Everything private is protected by row level
 * security, not by the key - see supabase/schema.sql.
 */

let cached: SupabaseClient | null = null;

function browser(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Supabase is not configured.");

  cached = createBrowserClient(url, key);
  return cached;
}

interface ProfileRow {
  id: string;
  name: string | null;
  cf_handle: string | null;
  cf_rating: number | null;
  level: number | null;
  placed_at: string | null;
  created_at: string | null;
}

const PROFILE_COLUMNS = "id, name, cf_handle, cf_rating, level, placed_at, created_at";

function displayName(user: User): string {
  const fromMetadata = typeof user.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
  return fromMetadata || (user.email ?? "").split("@")[0] || "Brewer";
}

function handleFromMetadata(user: User): string | undefined {
  const value = user.user_metadata?.cf_handle;
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function toProfile(user: User, row: ProfileRow | null): UserProfile {
  return {
    id: user.id,
    name: row?.name?.trim() || displayName(user),
    email: user.email ?? "",
    cfHandle: row?.cf_handle ?? handleFromMetadata(user),
    cfRating: row?.cf_rating ?? null,
    level: row?.level ?? null,
    placedAt: row?.placed_at ?? undefined,
    joinedAt: row?.created_at ?? user.created_at ?? new Date().toISOString(),
  };
}

async function loadProfile(user: User): Promise<UserProfile> {
  const supabase = browser();
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).maybeSingle<ProfileRow>();

  if (data) return toProfile(user, data);

  // The signup trigger normally creates the row; create it here if it did not run.
  const fallback = {
    id: user.id,
    name: displayName(user),
    cf_handle: handleFromMetadata(user) ?? null,
  };
  const { data: created } = await supabase
    .from("profiles")
    .upsert(fallback, { onConflict: "id" })
    .select(PROFILE_COLUMNS)
    .maybeSingle<ProfileRow>();

  return toProfile(user, created ?? null);
}

export const supabaseAuth: AuthService = {
  async signIn(email, password) {
    const supabase = browser();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error("Sign in failed. Try again.");
    return loadProfile(data.user);
  },

  async signUp({ name, email, password, cfHandle }) {
    const supabase = browser();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim(), cf_handle: cfHandle?.trim() || null } },
    });
    if (error) throw new Error(error.message);

    if (!data.session || !data.user) {
      // Email confirmation is on: there is no session yet, so the app cannot log in.
      throw new Error("Account created. Confirm the email address, then sign in.");
    }

    await supabase.from("profiles").upsert(
      { id: data.user.id, name: name.trim(), cf_handle: cfHandle?.trim() || null },
      { onConflict: "id" },
    );

    return loadProfile(data.user);
  },

  async signOut() {
    const supabase = browser();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  },
};

interface ProblemRow {
  id: string;
  source: "codeforces" | "barista" | null;
  title: string;
  rating: number;
  tags: string[] | null;
  time_limit_sec: number | string | null;
  memory_limit_mb: number | null;
  statement: string;
  input_format: string | null;
  output_format: string | null;
  samples: unknown;
  note: string | null;
  steps: unknown;
  origin: unknown;
  created_at: string | null;
}

function toProblem(row: ProblemRow): Problem {
  const samples = Array.isArray(row.samples)
    ? row.samples
        .map((sample) => {
          const item = (sample ?? {}) as Record<string, unknown>;
          return typeof item.input === "string" && typeof item.output === "string"
            ? { input: item.input, output: item.output }
            : null;
        })
        .filter((sample): sample is { input: string; output: string } => sample !== null)
    : [];

  const steps = (row.steps ?? {}) as Record<string, unknown>;
  const text = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

  return {
    id: row.id,
    source: row.source === "barista" ? "barista" : "codeforces",
    title: row.title,
    rating: row.rating,
    tags: (row.tags ?? []) as TopicId[],
    timeLimitSec: Number(row.time_limit_sec ?? 1) || 1,
    memoryLimitMb: row.memory_limit_mb ?? 256,
    statement: row.statement,
    inputFormat: row.input_format ?? "",
    outputFormat: row.output_format ?? "",
    samples,
    note: row.note ?? undefined,
    steps: { hint: text(steps.hint), idea: text(steps.idea), approach: text(steps.approach) },
    origin: (row.origin as Problem["origin"]) ?? undefined,
    createdAt: row.created_at ?? undefined,
  };
}

/**
 * ProblemService on top of the imported dataset (open-r1/codeforces).
 * An empty table falls back to the bundled 19 problems, so the site is never blank.
 */
export const supabaseProblems: ProblemService = {
  async list(query: ProblemQuery = {}) {
    const supabase = browser();
    let request = supabase.from("problems").select("*").order("rating", { ascending: true });

    if (query.minRating != null) request = request.gte("rating", query.minRating);
    if (query.maxRating != null) request = request.lte("rating", query.maxRating);
    if (query.topics?.length) request = request.overlaps("tags", query.topics);
    if (query.search?.trim()) request = request.ilike("title", `%${query.search.trim()}%`);

    const { data, error } = await request;
    if (error || !data?.length) return mockProblems.list(query);
    return (data as ProblemRow[]).map(toProblem);
  },

  async get(id) {
    const supabase = browser();
    const { data, error } = await supabase.from("problems").select("*").eq("id", id).maybeSingle<ProblemRow>();
    if (error || !data) return mockProblems.get(id);
    return toProblem(data);
  },
};
