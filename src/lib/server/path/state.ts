import type { SupabaseClient } from "@supabase/supabase-js";
import { FIELDS } from "@/lib/data/fields";
import type { Localized, PathLink, PathState } from "@/lib/path";
import { envLimit } from "../limits";
import { CATALOGUE, type Skill } from "./catalogue";
import { nextStep, skillMap, type Attempt } from "./score";

/** Reads and writes a student's path. Service role: every query names the user itself. */

export const CUSTOM_PATHS = 2;
const perDay = () => envLimit("AI_USER_DAILY_PROBLEMS", 8);
const DAY = 86_400_000;

interface Row {
  field: string | null;
  focus: string | null;
  title: Localized | null;
  about: string | null;
  skills: Skill[] | null;
  custom_used: number;
}

export interface OwnPath {
  field: string;
  focus: string | null;
  title: Localized;
  /** The whole focus as a search. */
  about: string;
  skills: Skill[];
  links: PathLink[];
}

/** Why a database call failed goes to the log; the route answers with one plain sentence. */
function must<T>({ data, error }: { data: T; error: { message: string } | null }, what: string): T {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

async function readRow(db: SupabaseClient, userId: string): Promise<Row | null> {
  return must(await db.from("learning_paths").select("field, focus, title, about, skills, custom_used").eq("user_id", userId).maybeSingle(), "Path not read") as Row | null;
}

function resolve(row: Row | null): OwnPath | null {
  if (!row?.field) return null;
  if (row.focus === null) {
    if (!row.skills?.length || !row.title) return null;
    // The places to practise that we know in this field, one from each focus.
    const links = Object.entries(CATALOGUE).flatMap(([key, { links }]) => (key.startsWith(`${row.field}/`) ? links.filter((l) => l.kind === "practice").slice(0, 1) : []));
    return { field: row.field, focus: null, title: row.title, about: row.about ?? "", skills: row.skills, links };
  }
  // A focus can leave the catalogue in a later version: the student then picks again.
  const key = `${row.field}/${row.focus}`;
  const content = Object.hasOwn(CATALOGUE, key) ? CATALOGUE[key] : null;
  const title = FIELDS.find((f) => f.id === row.field)?.focuses.find((f) => f.id === row.focus)?.name;
  return content && title ? { field: row.field, focus: row.focus, title, about: row.focus.replaceAll("-", " "), ...content } : null;
}

export const ownPath = async (db: SupabaseClient, userId: string) => resolve(await readRow(db, userId));

/** A skill of this student's path, with what the problem writer needs. */
export async function findSkill(db: SupabaseClient, userId: string, id: string): Promise<Skill | null> {
  return (await ownPath(db, userId))?.skills.find((s) => s.id === id) ?? null;
}

export async function problemsLeft(db: SupabaseClient, userId: string): Promise<number> {
  const since = new Date(Date.now() - DAY).toISOString();
  const { count, error } = await db.from("problems").select("id", { count: "exact", head: true }).eq("owner", userId).gt("owned_at", since);
  if (error || count === null) throw new Error(`Problems not counted: ${error?.message ?? "no count"}`);
  return Math.max(0, perDay() - count);
}

/** The problems of these skills and what the judge saw on them, newest first. */
async function attemptsOn(db: SupabaseClient, userId: string, skills: Skill[]): Promise<Attempt[]> {
  const problems = must(
    await db.from("problems").select("id, title, rating, skill").eq("owner", userId).in("skill", skills.map((s) => s.id)).order("owned_at", { ascending: false }).limit(100),
    "Path problems not read",
  )!;
  if (!problems.length) return [];
  const progress = must(
    await db.from("problem_progress").select("problem_id, wrong, hint_level, rated_solve").eq("user_id", userId).in("problem_id", problems.map((p) => p.id)),
    "Progress not read",
  )!;
  const seen = new Map(progress.map((p) => [p.problem_id, p]));
  return problems.map(({ id, title, rating, skill }) => {
    const p = seen.get(id);
    return { id, title, rating: rating ?? 800, skill, wrong: p?.wrong ?? 0, hints: p?.hint_level ?? 0, solved: p?.rated_solve ?? false };
  });
}

export async function loadState(db: SupabaseClient, userId: string): Promise<PathState> {
  const [row, left, profile] = await Promise.all([readRow(db, userId), problemsLeft(db, userId), db.from("profiles").select("level").eq("id", userId).maybeSingle()]);
  const state = { left, perDay: perDay(), customLeft: Math.max(0, CUSTOM_PATHS - (row?.custom_used ?? 0)) };
  const path = resolve(row);
  if (!path) return { ...state, path: null };

  const level = (must(profile, "Level not read") as { level: number | null } | null)?.level ?? null;
  const attempts = await attemptsOn(db, userId, path.skills);
  const skills = skillMap(path.skills, attempts, level);
  return {
    ...state,
    path: {
      field: path.field,
      focus: path.focus,
      title: path.title,
      skills,
      next: nextStep(skills, attempts, level),
      problems: attempts.map(({ id, title, rating, skill, solved }) => ({ id, title, rating, skill, solved })),
    },
  };
}

export async function savePath(db: SupabaseClient, userId: string, path: { field: string; focus: string | null; title: Localized | null; about: string | null; skills: Skill[] | null }): Promise<void> {
  must(await db.from("learning_paths").upsert({ user_id: userId, ...path, updated_at: new Date().toISOString() }), "Path not stored");
}

/** The last failed full runs on a skill, for the coach. */
export async function failedRuns(db: SupabaseClient, userId: string, skill: string) {
  const problems = must(
    await db.from("problems").select("id, title, statement, input_format, output_format").eq("owner", userId).eq("skill", skill).order("owned_at", { ascending: false }).limit(20),
    "Path problems not read",
  )!;
  if (!problems.length) return [];
  const runs = must(
    await db
      .from("submissions")
      .select("problem_id, verdict, language, code")
      .eq("user_id", userId)
      .eq("verified", true) // written by the judge, not by a browser
      .neq("verdict", "accepted")
      .in("problem_id", problems.map((p) => p.id))
      .order("created_at", { ascending: false })
      .limit(3),
    "Runs not read",
  )!;
  return runs.map((run) => ({ ...run, problem: problems.find((p) => p.id === run.problem_id)! }));
}
