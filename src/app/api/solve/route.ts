import { getProblem } from "@/lib/data/problems";
import { requireUser, tooMany } from "@/lib/server/guard";
import { isLanguage } from "@/lib/server/journal";
import { rateLimit, readJson } from "@/lib/server/limits";
import { addOps, answerQuestion, startSession } from "@/lib/server/solve-session";
import { jsonError } from "@/lib/server/sse";
import { MAX_OPS, type SolveRequestBody } from "@/lib/solve-journal";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/solve - the proof that a solution was written here.
 *
 *  start   -> { sid }               a problem was opened
 *  type    -> { seq, wait }         edits from the editor, in order
 *  answer  -> { correct, left, award? }   the question after Accepted
 *
 * Nothing here trusts the browser: see src/lib/server/journal.ts.
 */

const MAX_BODY_BYTES = 300_000;
const UUID = /^[0-9a-f-]{36}$/;

export async function POST(request: Request) {
  // Editors report every few seconds, so a whole lab on one address needs its own, larger count.
  const user = await requireUser(request, 3000, "solveip");
  if (user instanceof Response) return user;
  const wait = rateLimit(`solve:${user.id}`, 60, 60_000);
  if (wait) return tooMany(wait);

  const read = await readJson(request, MAX_BODY_BYTES);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);
  const body = (read.value ?? {}) as Partial<Record<string, unknown>> & { action?: SolveRequestBody["action"] };
  const { problemId } = body;
  if (typeof problemId !== "string" || !/^[\w./-]{1,64}$/.test(problemId)) return jsonError(400, "bad_request", "A problem is required.");

  const db = createAdminClient();
  if (!db) return jsonError(503, "unavailable", "This service is not available right now.");

  try {
    if (body.action === "start" && isLanguage(body.language)) {
      if (!getProblem(problemId)) {
        const { data, error } = await db.from("problems").select("source, owner").eq("id", problemId).maybeSingle();
        if (error) throw new Error(error.message);
        if (!data || (data.source === "barista" && data.owner !== user.id)) return jsonError(400, "bad_request", "Unknown problem.");
      }
      return Response.json({ sid: await startSession(db, user.id, problemId, body.language, body.fresh === true) });
    }
    if (body.action === "type" && typeof body.sid === "string" && UUID.test(body.sid) && Number.isInteger(body.seq) && (body.seq as number) >= 0 && Array.isArray(body.ops) && body.ops.length <= MAX_OPS) {
      const done = await addOps(db, user.id, problemId, body.sid, body.seq as number, body.ops);
      return done ? Response.json(done) : Response.json({ restart: true }, { status: 409 });
    }
    if (body.action === "answer" && typeof body.id === "string" && UUID.test(body.id)) {
      return Response.json(await answerQuestion(db, user.id, problemId, body.id, body.answers));
    }
  } catch (error) {
    console.error("[solve]", (error as Error).message);
    return Response.json({ error: "unavailable" }, { status: 500 });
  }
  return jsonError(400, "bad_request", "Unknown action.");
}
