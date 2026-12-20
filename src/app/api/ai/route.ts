import { randomUUID } from "node:crypto";
import { getProblem } from "@/lib/data/problems";
import { TOPICS } from "@/lib/data/topics";
import { reserve, spend } from "@/lib/server/ai/budget";
import { chatMessages } from "@/lib/server/ai/chat";
import { buildProblem, storeProblem, type Scenario } from "@/lib/server/ai/factory";
import { asInt, asObject, asText, looksLikeCode, parseJsonObject } from "@/lib/server/ai/parse";
import { explain, paidAsk, startTalking, tutorAnswer } from "@/lib/server/ai/paid";
import { aiConfigured } from "@/lib/server/ai/providers";
import { writeHints } from "@/lib/server/ai/skills";
import { findSkill, problemsLeft } from "@/lib/server/path/state";
import { requireUser, tooMany } from "@/lib/server/guard";
import { judge0Endpoint } from "@/lib/server/judge0-endpoint";
import { clientIp, ipKey, rateLimit, readJson } from "@/lib/server/limits";
import { PublicError, eventStream, jsonError } from "@/lib/server/sse";
import type { AiStreamEvent } from "@/lib/services/protocol";
import { mapProblemRow } from "@/lib/services/supabase/problem-row";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Problem, TopicId } from "@/lib/types";

/**
 * POST /api/ai - Barista, server-side. Every answer is an event stream.
 *
 * "chat"     → { type: "delta", text } chunks (the pages use /api/ai/chat: same code, same budget)
 * "generate" → { type: "stage" } … then { type: "problem", problem }
 * "hint"     → { type: "hint", level, text }: the next graded hint of a problem
 * "plan"     → { type: "plan", ratings, next }: topic ratings and what to solve next
 *
 * Models: src/lib/server/ai/providers.ts. Instructions: ai/skills.ts. No key and
 * no provider name ever reaches the browser. Signed-in users only; each call is
 * paid from the token budgets in ai/budget.ts.
 */

export const maxDuration = 300;

const MAX_BODY_BYTES = 256_000;
const DAY = 86_400_000;

const TOPIC_IDS = new Set<string>(TOPICS.map((t) => t.id));
/** Used only when there is no judge to prove a problem with (see ai/factory.ts). */
function generatePrompt(topic: TopicId, rating: number) {
  const band =
    rating < 1000
      ? "Very easy: one observation, O(n) or O(n log n), small input limits."
      : rating < 1400
        ? "Easy: one clean observation, standard greedy/sorting/implementation."
        : rating < 1800
          ? "Medium: a known technique applied with one twist (binary search on the answer, prefix sums, simple DP)."
          : "Harder: combine two techniques, but keep the statement short.";

  return `You write original competitive-programming problems for ICPC students.

Topic: ${topic}
Target difficulty: Codeforces rating ${rating}. ${band}

Return ONLY a JSON object, no prose and no code fences, with exactly these keys:
{
  "title": "short English title, 2-4 words",
  "statement": "80-160 words, self-contained, no story padding",
  "inputFormat": "one or two sentences with the constraints",
  "outputFormat": "one sentence",
  "samples": [{ "input": "exact stdin", "output": "exact expected stdout" }],
  "steps": { "hint": "a guiding question", "idea": "the key observation", "approach": "the algorithm and its complexity" },
  "timeLimitSec": 1,
  "memoryLimitMb": 256
}

Hard rules:
- The sample output must be the correct answer for the sample input. Recompute it before answering.
- The answer is deterministic and printed exactly (integers or a single string).
- Constraints must make the intended complexity necessary.
- English only. No markdown. No commentary outside the JSON.`;
}

interface RawProblem {
  title?: unknown;
  statement?: unknown;
  inputFormat?: unknown;
  outputFormat?: unknown;
  samples?: unknown;
  steps?: unknown;
  timeLimitSec?: unknown;
  memoryLimitMb?: unknown;
}

/** Accepts the model's JSON only when it has everything the solve page needs. */
function toProblem(raw: RawProblem, topic: TopicId, rating: number): Problem | null {
  const title = asText(raw.title, 120);
  const statement = asText(raw.statement, 2400);
  const inputFormat = asText(raw.inputFormat, 600);
  const outputFormat = asText(raw.outputFormat, 600);
  const steps = (raw.steps ?? {}) as Record<string, unknown>;
  const hint = asText(steps.hint, 400);
  const idea = asText(steps.idea, 600);
  const approach = asText(steps.approach, 600);

  const samples = Array.isArray(raw.samples)
    ? raw.samples
        .map((sample) => {
          const item = (sample ?? {}) as Record<string, unknown>;
          const input = typeof item.input === "string" ? item.input : undefined;
          const output = typeof item.output === "string" ? item.output : undefined;
          return input != null && output != null && output.trim() ? { input, output } : null;
        })
        .filter((sample): sample is { input: string; output: string } => sample !== null)
        .slice(0, 3)
    : [];

  if (!title || !statement || !inputFormat || !outputFormat || !hint || !idea || !approach || !samples.length) return null;

  return {
    // /api/judge accepts "brew-" ids only.
    id: `brew-${randomUUID().slice(0, 13)}`,
    source: "barista",
    title,
    rating,
    tags: [topic],
    timeLimitSec: asInt(raw.timeLimitSec, 1, 1, 5),
    memoryLimitMb: asInt(raw.memoryLimitMb, 256, 64, 512),
    statement,
    inputFormat,
    outputFormat,
    samples,
    steps: { hint, idea, approach },
    createdAt: new Date().toISOString(),
  };
}

/** A problem as its owner may see it. Null when it does not exist or is not theirs. */
async function findProblem(userId: string, id: string): Promise<Problem | null> {
  const db = createAdminClient();
  if (db) {
    const { data, error } = await db.from("problems").select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(`Problem lookup failed: ${error.message}`);
    if (data) return data.source === "barista" && data.owner !== userId ? null : mapProblemRow(data);
  }
  return getProblem(id) ?? null;
}

/** Writing one problem costs about this much: one draft, two solutions, a review. */
const BUILD_TOKENS = 30_000;
const BUILD_MS = 240_000;
const MAX_BUILDS = 2;
const building = new Set<string>();

async function generate(user: { id: string; address: string }, topic: TopicId, rating: number, signal: AbortSignal, send: (event: AiStreamEvent) => void, skill?: Scenario): Promise<Problem> {
  const db = createAdminClient();
  if (!db || !judge0Endpoint()) return generateUnproven(user, topic, rating, signal, send);

  if ((await problemsLeft(db, user.id)) < 1) throw new PublicError("You have today's problems already. Solve them, and come back tomorrow.");

  // A finished problem from the stock is instant and free.
  const { data: claimed, error } = await (skill
    ? db.rpc("claim_skill_problem", { p_user: user.id, p_skill: skill.id, p_rating: rating })
    : db.rpc("claim_problem", { p_user: user.id, p_topic: topic, p_rating: rating }));
  if (error) console.error("[ai] stock not read", error.message);
  if (claimed) {
    const ready = await findProblem(user.id, claimed as string);
    if (ready) return ready;
  }

  if (building.has(user.id)) throw new PublicError("You already have a problem brewing.");
  if (building.size >= MAX_BUILDS) throw new PublicError("Barista is brewing for other students. Try again in a minute.");
  building.add(user.id);
  try {
    const held = await reserve(db, user.id, user.address, BUILD_TOKENS);
    const outcome = await spend(held, signal, () =>
      buildProblem(topic, rating, { signal, deadline: Date.now() + BUILD_MS, tokens: BUILD_TOKENS, onStage: (stage) => send({ type: "stage", stage }) }, skill),
    );
    if (!outcome.problem) {
      console.warn(`[ai] problem dropped: ${outcome.reason}`);
      throw new PublicError("The problem did not pass our checks, so we threw it away. Try again.");
    }
    await storeProblem(db, outcome.problem, user.id);
    const { id } = outcome.problem;
    const stored = await findProblem(user.id, id);
    if (!stored) throw new Error(`Problem ${id} vanished`);
    return stored;
  } finally {
    building.delete(user.id);
  }
}

/** The original path, for a machine without Judge0: the model's word is all we have. */
async function generateUnproven(user: { id: string; address: string }, topic: TopicId, rating: number, signal: AbortSignal, send: (event: AiStreamEvent) => void): Promise<Problem> {
  send({ type: "stage", stage: 0 });
  send({ type: "stage", stage: 1 });
  const prompt = generatePrompt(topic, rating);
  const options = { maxTokens: 1400, temperature: 0.7, signal };
  const first = (await paidAsk(user, [{ role: "user", content: prompt }], options)).text;
  let problem = toProblem(parseJsonObject(first) ?? {}, topic, rating);
  if (!problem) {
    send({ type: "stage", stage: 2 });
    const second = await paidAsk(
      user,
      [
        { role: "user", content: prompt },
        { role: "assistant", content: first.slice(0, 4000) },
        { role: "user", content: "That was not valid JSON in the required shape. Answer again with the JSON object only." },
      ],
      options,
    );
    problem = toProblem(parseJsonObject(second.text) ?? {}, topic, rating);
  }
  if (!problem) throw new PublicError("Barista could not write a complete problem. Try again.");
  return problem;
}

const STEPS = ["hint", "idea", "approach"] as const;

/** Opens the next hint. The server keeps the count, because hints lower the rating reward. */
async function nextHint(user: { id: string; address: string }, problem: Problem, level: number, signal: AbortSignal) {
  const db = createAdminClient();
  let steps = asObject(problem.steps);
  const { data: saved } = db ? await db.from("problem_solutions").select("steps").eq("problem_id", problem.id).maybeSingle() : { data: null };
  if (saved?.steps) steps = asObject(saved.steps);

  if (!STEPS.every((key) => asText(steps[key], 600))) {
    // Written once from the statement, without any student's code, then kept for everybody.
    const text = [problem.title, problem.statement, `Input: ${problem.inputFormat}`, `Output: ${problem.outputFormat}`].join("\n\n").slice(0, 6000);
    const answer = await paidAsk(user, [{ role: "user", content: writeHints(text) }], { maxTokens: 1500, temperature: 0.3, signal });
    const written = parseJsonObject(answer.text) ?? {};
    const clean = Object.fromEntries(STEPS.map((key) => [key, asText(written[key], 600)]));
    if (STEPS.some((key) => !clean[key] || looksLikeCode(clean[key]))) throw new PublicError("Barista could not write a good hint. Try again.");
    steps = clean;
    if (db && getProblem(problem.id)?.id !== problem.id) {
      const { error } = await db.from("problem_solutions").upsert({ problem_id: problem.id, steps });
      if (error) console.error("[ai] hints not stored", error.message);
    }
  }

  // Counted before it is shown. Problems outside the database have no rating to protect.
  if (db) {
    const { data: open, error } = await db.rpc("open_hint", { p_user: user.id, p_problem: problem.id, p_level: level });
    if (error && error.code !== "23503") throw new Error(`Hint not counted: ${error.message}`);
    if (!error && (open as number) < level) throw new PublicError("Open the previous hint first.");
  }
  return String(steps[STEPS[level - 1]]);
}

/** Weakest topic first, a little above the student's rating there. */
async function plan(userId: string) {
  const db = createAdminClient();
  const { data, error } = db ? await db.from("topic_ratings").select("topic, rating, solved").eq("user_id", userId) : { data: null, error: null };
  if (error) throw new Error(`Ratings not read: ${error.message}`);
  const ratings = (data ?? []).filter((r) => TOPIC_IDS.has(r.topic)) as { topic: TopicId; rating: number; solved: number }[];
  const weakest = [...ratings].sort((a, b) => a.rating - b.rating)[0];
  return {
    ratings,
    next: weakest ? { topic: weakest.topic, rating: Math.min(2000, Math.max(800, Math.round((weakest.rating + 75) / 100) * 100)) } : null,
  };
}

export async function POST(request: Request) {
  const account = await requireUser(request);
  if (account instanceof Response) return account;
  const user = { id: account.id, address: ipKey(clientIp(request.headers)) };

  const read = await readJson(request, MAX_BODY_BYTES);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);
  const body = asObject(read.value);

  // Chat, brewing and the plan need a model. A hint does not: the steps are stored
  // with the problem, and the database no longer lets a browser select them, so this
  // route is the only way to open one. It still needs an account (above).
  if (!aiConfigured() && body.action !== "hint") return jsonError(503, "unavailable", "This service is not available right now.");
  const stream = (run: (send: (event: AiStreamEvent) => void) => Promise<void>) => eventStream((send) => run(send).catch(explain));

  /** At most two open answers per user, so nobody holds every provider connection. */
  const talk = (run: (send: (event: AiStreamEvent) => void) => Promise<void>) => {
    const done = startTalking(user.id);
    if (!done) return tooMany(5);
    return stream((send) => run(send).finally(done));
  };

  if (body.action === "chat") {
    const chat = chatMessages({ ...asObject(body.context), messages: body.messages });
    if (!chat) return jsonError(400, "bad_request", "messages must contain at least one message.");
    const wait = rateLimit(`aichat:user:${user.id}`, 8, 60_000);
    if (wait) return tooMany(wait);
    return talk(async (send) => {
      await tutorAnswer(user, chat, { signal: request.signal, onText: (text) => send({ type: "delta", text }) });
    });
  }

  if (body.action === "generate") {
    if (typeof body.topic !== "string" || !TOPIC_IDS.has(body.topic)) return jsonError(400, "bad_request", "Unknown topic.");
    const wait = rateLimit(`ai:gen:${user.id}`, 5, 600_000) || rateLimit(`aigenday:${user.id}`, 30, DAY);
    if (wait) return tooMany(wait);
    let topic = body.topic as TopicId;
    const rating = asInt(body.rating, 1000, 800, 2400);
    let skill: Scenario | undefined;
    if (body.skill !== undefined) {
      // The browser names a skill of its own path; what the skill is comes from us.
      const db = createAdminClient();
      const found = db && typeof body.skill === "string" ? await findSkill(db, user.id, body.skill) : null;
      if (!found) return jsonError(400, "bad_request", "This skill is not in your path.");
      topic = found.topic;
      skill = found;
    }
    return stream(async (send) => {
      const problem = await generate(user, topic, rating, request.signal, send, skill);
      send({ type: "stage", stage: 3 });
      send({ type: "problem", problem });
    });
  }

  if (body.action === "hint") {
    const { problemId, level } = body;
    if (typeof problemId !== "string" || !/^[\w./-]{1,64}$/.test(problemId) || (level !== 1 && level !== 2 && level !== 3)) {
      return jsonError(400, "bad_request", "A problem and a hint level from 1 to 3 are required.");
    }
    const wait = rateLimit(`ai:hint:${user.id}`, 20, 60_000);
    if (wait) return tooMany(wait);
    const problem = await findProblem(user.id, problemId);
    if (!problem) return jsonError(400, "bad_request", "Unknown problem.");
    return talk(async (send) => send({ type: "hint", level, text: await nextHint(user, problem, level, request.signal) }));
  }

  if (body.action === "plan") {
    const wait = rateLimit(`ai:plan:${user.id}`, 30, 60_000);
    if (wait) return tooMany(wait);
    return stream(async (send) => send({ type: "plan", ...(await plan(user.id)) }));
  }

  return jsonError(400, "bad_request", "Unknown action.");
}
