import { randomInt, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { JournalOp } from "@/lib/solve-journal";
import type { JudgeResult, Language, SampleTest, SolveProof } from "@/lib/types";
import { QUESTIONS_PER_PROBLEM, QUESTION_SECONDS, answersMatch, applyOps, journalFault, newJournal, pickTraces, reopen, type Journal, type Trace } from "./journal";

/** Stores what ./journal.ts decides. The service role is the only one that can reach the table. */

interface ProblemFacts {
  id: string;
  rating: number;
  source: "codeforces" | "barista";
  samples: SampleTest[];
}

interface Question {
  id: string;
  expires: number;
  traces: Trace[];
  rating: number;
  source: ProblemFacts["source"];
  hidden: boolean;
}

interface Row {
  sid: string;
  seq: number;
  /** Null: too old, its text was dropped to make room (trim_solve_sessions). */
  journal: Journal | null;
  asked: number;
  question: Question | null;
}

const TABLE = "solve_sessions";

/** What one account may keep as typed code. An ordinary solution takes about 3 KB. */
const MAX_KEPT_BYTES = 5_000_000;
/** Smaller texts are not worth a query: even 1,500 of them stay harmless. */
const SMALL_TEXT = 8_000;

/** Makes room after a large text was stored. Never throws: the edits themselves are in. */
async function makeRoom(db: SupabaseClient, userId: string, journal: Journal): Promise<void> {
  const size = [...Object.values(journal.texts), ...journal.past].reduce((sum, text) => sum + text.length, 0);
  if (size <= SMALL_TEXT) return;
  const { error } = await db.rpc("trim_solve_sessions", { p_user: userId, p_bytes: MAX_KEPT_BYTES });
  if (error) console.error("[solve] old typing not dropped", error.message);
}

async function load(db: SupabaseClient, userId: string, problemId: string): Promise<Row | null> {
  const { data, error } = await db.from(TABLE).select("sid, seq, journal, asked, question").eq("user_id", userId).eq("problem_id", problemId).maybeSingle();
  if (error) throw new Error(`Solve session could not be read: ${error.message}`);
  const row = data as Row | null;
  return row && { ...row, journal: row.journal?.texts ? row.journal : null };
}

/** Opens a problem. A second window takes over: only the newest one is listened to. */
export async function startSession(db: SupabaseClient, userId: string, problemId: string, language: Language, fresh: boolean): Promise<string> {
  const row = await load(db, userId, problemId);
  const sid = randomUUID();
  const journal = row?.journal ? reopen(row.journal, language, fresh) : newJournal(language, Date.now());
  const { error } = await db.from(TABLE).upsert({ user_id: userId, problem_id: problemId, sid, seq: 0, journal, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Solve session could not be stored: ${error.message}`);
  await makeRoom(db, userId, journal);
  return sid;
}

/**
 * Adds edits. `seq` counts edits since the start, so a repeated request changes
 * nothing and a lost one is noticed. Null: the editor must start again.
 */
export async function addOps(db: SupabaseClient, userId: string, problemId: string, sid: string, seq: number, ops: JournalOp[]): Promise<{ seq: number; wait: number } | null> {
  const row = await load(db, userId, problemId);
  if (!row?.journal || row.sid !== sid || seq > row.seq) return null;
  const done = applyOps(row.journal, ops.slice(row.seq - seq), Date.now());
  if (!done) return null;
  const next = row.seq + done.applied;
  const { data, error } = await db
    .from(TABLE)
    .update({ seq: next, journal: done.journal, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("problem_id", problemId)
    // Two requests at once: the second one finds nothing to update.
    .eq("sid", sid)
    .eq("seq", row.seq)
    .select("seq");
  if (error) throw new Error(`Edits could not be stored: ${error.message}`);
  if (!data.length) return null;
  await makeRoom(db, userId, done.journal);
  return { seq: next, wait: done.wait };
}

/**
 * After a proven Accepted. Null: give the points now. Otherwise what the student
 * is told. `printed` is null for the placement test, which asks nothing.
 */
export async function proveSolve(userId: string, problem: ProblemFacts, language: Language, code: string, hidden: boolean, printed: Trace[] | null): Promise<SolveProof | null> {
  const db = createAdminClient();
  if (!db) return null;
  if (printed) {
    const { data, error } = await db.from("solved_problems").select("problem_id").eq("user_id", userId).eq("problem_id", problem.id).maybeSingle();
    if (error) throw new Error(`Solved problems could not be read: ${error.message}`);
    // Its points were given before: nothing left to protect.
    if (data) return null;
  }

  const row = await load(db, userId, problem.id);
  const fault = journalFault(row?.journal ?? null, language, code);
  if (fault || !row) return { status: "unverified", reason: fault ?? "none" };
  if (!printed) return null;

  const traces = pickTraces(printed, problem.samples.map((sample) => sample.input), () => randomInt(1 << 30) / (1 << 30));
  // Only large tests: nobody can work those out by hand, so the typing has to do.
  if (!traces.length) return null;
  if (row.asked >= QUESTIONS_PER_PROBLEM) return { status: "unverified", reason: "questions" };

  const question: Question = { id: randomUUID(), expires: Date.now() + (QUESTION_SECONDS + 5) * 1000, traces, rating: problem.rating, source: problem.source, hidden };
  // Counted when asked, not when answered: closing the window does not buy another one.
  const { data, error } = await db.from(TABLE).update({ question, asked: row.asked + 1 }).eq("user_id", userId).eq("problem_id", problem.id).eq("asked", row.asked).select("asked");
  if (error || !data.length) throw new Error(`Question could not be stored: ${error?.message ?? "changed meanwhile"}`);
  return { status: "question", id: question.id, inputs: traces.map((trace) => trace.input), seconds: QUESTION_SECONDS };
}

/** One answer per question, right or wrong. */
export async function answerQuestion(db: SupabaseClient, userId: string, problemId: string, id: string, answers: unknown): Promise<{ correct: boolean; left: number; award?: JudgeResult["award"] }> {
  const row = await load(db, userId, problemId);
  const question = row?.question;
  const left = Math.max(0, QUESTIONS_PER_PROBLEM - (row?.asked ?? 0));
  if (!question || question.id !== id) return { correct: false, left };
  // Taken away first, and only one request can take it: no second guess.
  const { data, error } = await db.from(TABLE).update({ question: null }).eq("user_id", userId).eq("problem_id", problemId).eq("question->>id", id).select("asked");
  if (error) throw new Error(`Answer could not be taken: ${error.message}`);
  if (!data.length || Date.now() > question.expires || !answersMatch(question.traces.map((trace) => trace.output), answers)) return { correct: false, left };

  const award = await awardSolve(userId, { id: problemId, rating: question.rating, source: question.source });
  if (question.hidden) await rateResult(userId, problemId, true);
  return { correct: true, left, award };
}

/** First verified Accepted moves the level; any later one returns gained 0. */
export async function awardSolve(userId: string, problem: Pick<ProblemFacts, "id" | "rating" | "source">): Promise<JudgeResult["award"]> {
  const db = createAdminClient();
  if (!db) return undefined;
  const { data, error } = await db.rpc("award_solve", {
    p_user: userId,
    p_problem: problem.id,
    p_rating: problem.rating,
    p_barista: problem.source === "barista",
  });
  if (error) {
    console.error("[judge] award", error.message);
    return undefined;
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return undefined;
  return { before: row.level_before, after: row.level_after, gained: row.gained };
}

/** Moves the topic ratings. A failure here must not change the verdict. */
export async function rateResult(userId: string, problemId: string, accepted: boolean): Promise<void> {
  const { error } = (await createAdminClient()?.rpc("apply_result", { p_user: userId, p_problem: problemId, p_accepted: accepted })) ?? { error: null };
  if (error) console.error("[judge] rating not updated", error.message);
}
