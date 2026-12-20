import { FIELDS } from "@/lib/data/fields";
import { CUSTOM_MAX, CUSTOM_MIN } from "@/lib/path";
import { BudgetError } from "@/lib/server/ai/budget";
import { classify } from "@/lib/server/ai/guard";
import { paidAsk, startTalking, type Payer } from "@/lib/server/ai/paid";
import { asObject, clip, dropTags } from "@/lib/server/ai/parse";
import { AiError, aiConfigured } from "@/lib/server/ai/providers";
import { coachSkill, mapFocus } from "@/lib/server/ai/skills";
import { requireUser, tooMany } from "@/lib/server/guard";
import { clientIp, ipKey, rateLimit, readJson } from "@/lib/server/limits";
import { CATALOGUE } from "@/lib/server/path/catalogue";
import { OWN_TOPICS, readOwnPath } from "@/lib/server/path/own";
import { material } from "@/lib/server/path/research";
import { CUSTOM_PATHS, failedRuns, loadState, ownPath, savePath } from "@/lib/server/path/state";
import { PublicError, jsonError } from "@/lib/server/sse";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * POST /api/path - "My path": the student's field, its skills and what to do next.
 *
 * "load"   → PathState
 * "choose" → a focus of the catalogue → PathState
 * "custom" → the student's own words, mapped once by a model and checked by us → PathState
 * "links"  → learning material for a skill of their path
 * "coach"  → what their failed runs on a skill say, in words
 *
 * Problems are written by /api/ai ("generate" with a skill). Levels come from judged
 * runs (server/path/score.ts); a model only ever writes words here.
 */

export const maxDuration = 120;

const HOUR = 3_600_000;
const bad = (message: string) => jsonError(400, "bad_request", message);
const answer = (body: unknown) => Response.json(body, { headers: { "cache-control": "private, no-store" } });
/** Students whose own path is being written: one at a time each. */
const mapping = new Set<string>();

async function mapOwn(db: SupabaseClient, payer: Payer, field: (typeof FIELDS)[number], text: string, signal: AbortSignal): Promise<void> {
  const { data: taken, error } = await db.rpc("take_custom_path", { p_user: payer.id, p_limit: CUSTOM_PATHS });
  if (error) throw new Error(`Path not counted: ${error.message}`);
  if (!taken) throw new PublicError("You have used your own paths. Pick one from the list.");
  let ours = true;
  try {
    const write = () =>
      paidAsk(
        payer,
        [
          { role: "system", content: mapFocus(field.name.en, OWN_TOPICS) },
          { role: "user", content: `<focus>\n${dropTags(text, "focus")}\n</focus>` },
        ],
        { maxTokens: 6_000, temperature: 0.4, think: true, firstMs: 30_000, totalMs: 55_000, signal, once: true },
      ).then((written) => readOwnPath(written.text));
    const [{ decision }, first] = await Promise.all([classify(text, signal), write()]);
    // An answer that does not parse is the model's slip: once more.
    const path = decision === "practice" ? (first ?? (await write())) : "rejected";
    if (path === "rejected") {
      // Asking for something we do not teach costs the try, or it could be asked forever.
      ours = false;
      throw new PublicError("Barista can't make a path from this. Describe something you want to learn.");
    }
    if (!path) throw new PublicError("Barista could not finish this path. Try again, or describe it in other words.");
    await savePath(db, payer.id, { field: field.id, focus: null, ...path });
    ours = false;
  } finally {
    // Closing the tab is not our failure: the model was paid.
    if (ours && !signal.aborted) {
      const { error: kept } = await db.rpc("return_custom_path", { p_user: payer.id });
      if (kept) console.error("[path] try not returned", kept.message);
    }
  }
}

async function coach(db: SupabaseClient, payer: Payer, skill: { id: string; name: { en: string } }, locale: "en" | "ar", signal: AbortSignal): Promise<string> {
  const runs = await failedRuns(db, payer.id, skill.id);
  if (!runs.length) throw new PublicError("There is no failed run to learn from yet.");
  const { problem } = runs[0];
  const statement = [problem.title, problem.statement, `Input: ${problem.input_format}`, `Output: ${problem.output_format}`].join("\n\n").slice(0, 4000);
  const code = runs.map((run, i) => `Run ${i + 1} (newest first), ${run.language}, ${run.verdict}, problem "${run.problem.title}":\n${clip(run.code ?? "", 2500)}`).join("\n\n");
  const { text } = await paidAsk(
    payer,
    [
      { role: "system", content: coachSkill(locale) },
      { role: "user", content: `Skill: ${skill.name.en}\n<problem>\n${dropTags(statement, "problem", "code")}\n</problem>\n<code>\n${dropTags(code, "problem", "code")}\n</code>` },
    ],
    { maxTokens: 900, temperature: 0.3, signal },
  );
  const note = text.replace(/```[\s\S]*?(```|$)/g, "").trim();
  if (!note) throw new PublicError("Barista had nothing clear to say. Try again.");
  return clip(note, 1500);
}

export async function POST(request: Request) {
  const account = await requireUser(request);
  if (account instanceof Response) return account;
  const db = createAdminClient();
  if (!db) return jsonError(503, "unavailable", "This service is not available right now.");
  const payer: Payer = { id: account.id, address: ipKey(clientIp(request.headers)) };

  const read = await readJson(request, 4_000);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);
  const body = asObject(read.value);
  const wait = rateLimit(`path:${payer.id}`, 40, 60_000);
  if (wait) return tooMany(wait);

  try {
    if (body.action === "load") return answer(await loadState(db, payer.id));

    if (body.action === "choose") {
      const { field, focus } = body;
      if (typeof field !== "string" || typeof focus !== "string" || !Object.hasOwn(CATALOGUE, `${field}/${focus}`)) return bad("Unknown focus.");
      await savePath(db, payer.id, { field, focus, title: null, about: null, skills: null });
      return answer(await loadState(db, payer.id));
    }

    if (body.action === "custom") {
      const field = FIELDS.find((f) => f.id === body.field);
      const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
      if (!field) return bad("Unknown field.");
      if (text.length < CUSTOM_MIN || text.length > CUSTOM_MAX) return bad(`Use ${CUSTOM_MIN} to ${CUSTOM_MAX} characters.`);
      if (!aiConfigured()) return jsonError(503, "unavailable", "This service is not available right now.");
      if (mapping.has(payer.id)) return tooMany(10);
      const pause = rateLimit(`pathown:${payer.id}`, 5, HOUR);
      if (pause) return tooMany(pause);
      mapping.add(payer.id);
      try {
        await mapOwn(db, payer, field, text, request.signal);
      } finally {
        mapping.delete(payer.id);
      }
      return answer(await loadState(db, payer.id));
    }

    if (body.action === "links" || body.action === "coach") {
      const path = await ownPath(db, payer.id);
      const skill = path?.skills.find((s) => s.id === body.skill);
      if (!path || !skill) return bad("This skill is not in your path.");
      if (body.action === "links") {
        const found = await material(skill.search, path.about, payer.id, request.signal);
        return answer({ links: [...found, ...path.links.filter((l) => !found.some((f) => f.url === l.url))] });
      }
      if (!aiConfigured()) return jsonError(503, "unavailable", "This service is not available right now.");
      const pause = rateLimit(`pathcoach:${payer.id}`, 10, HOUR);
      if (pause) return tooMany(pause);
      const done = startTalking(payer.id); // shares the two open answers of the chat
      if (!done) return tooMany(5);
      try {
        return answer({ note: await coach(db, payer, skill, body.locale === "ar" ? "ar" : "en", request.signal) });
      } finally {
        done();
      }
    }
  } catch (error) {
    if (error instanceof PublicError || error instanceof BudgetError) return jsonError(422, "unavailable", error.message);
    if (error instanceof AiError) return jsonError(422, "unavailable", "Barista is busy right now. Try again in a minute.");
    console.error("[path]", error);
    return jsonError(500, "unavailable", "Something went wrong. Try again.");
  }
  return bad("Unknown action.");
}
