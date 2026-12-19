import { asObject } from "@/lib/server/ai/parse";
import { chatMessages } from "@/lib/server/ai/chat";
import { explain, startTalking, tutorAnswer } from "@/lib/server/ai/paid";
import { aiConfigured } from "@/lib/server/ai/providers";
import { requireUser, tooMany } from "@/lib/server/guard";
import { clientIp, envLimit, ipKey, rateLimit, readJson } from "@/lib/server/limits";
import { eventStream, jsonError } from "@/lib/server/sse";

/**
 * POST /api/ai/chat - streams one Barista answer.
 *
 * Request : { problem, code, language, result, locale, messages }
 * Response: text/event-stream of { type: "text", text } then { type: "done" }
 *           or { type: "error", message }
 *
 * The model keys never reach the browser. Without any AI key the route answers
 * 503 and the app keeps the honest "not connected yet" reply instead of faking
 * one. Providers and failover: src/lib/server/ai/providers.ts.
 *
 * Every call costs money, so it passes three gates: who is calling, how often,
 * and the daily token budgets in src/lib/server/ai/budget.ts.
 */

export const maxDuration = 60;

const MAX_BODY_BYTES = 128_000;
const DAY = 86_400_000;

type ChatEvent = { type: "text"; text: string } | { type: "done" };

const accountsConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

export async function POST(request: Request) {
  if (!aiConfigured()) {
    return jsonError(503, "not_configured", "Barista's model is not connected yet. Add an AI key on the server to switch it on.");
  }

  // A signed-in user or, with no accounts set up, one address.
  const address = ipKey(clientIp(request.headers));
  let payer: { id: string; address: string };
  if (accountsConfigured()) {
    const user = await requireUser(request);
    if (user instanceof Response) return user;
    payer = { id: user.id, address };
  } else {
    const site = request.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return jsonError(403, "forbidden", "Cross-site requests are not allowed.");
    payer = { id: `anon:${address}`, address };
  }

  const read = await readJson(request, MAX_BODY_BYTES);
  if (!read.ok) return jsonError(read.status, read.status === 413 ? "too_large" : "bad_request", read.message);
  const chat = chatMessages(asObject(read.value));
  if (!chat) return jsonError(400, "bad_request", "Ask a question first.");

  const wait =
    rateLimit(`aichat:user:${payer.id}`, 8, 60_000) ||
    rateLimit(`aichatday:${payer.id}`, envLimit("AI_USER_DAILY_LIMIT", 150), DAY) ||
    rateLimit("aichatsite", envLimit("AI_DAILY_LIMIT", 3000), DAY);
  if (wait) return tooMany(wait);

  const done = startTalking(payer.id);
  if (!done) return tooMany(5);

  return eventStream(async (send) => {
    try {
      await tutorAnswer(payer, chat, {
        totalMs: 50_000,
        signal: request.signal,
        onText: (text) => send({ type: "text", text } satisfies ChatEvent),
      });
      send({ type: "done" } satisfies ChatEvent);
    } catch (error) {
      explain(error);
    } finally {
      done();
    }
  });
}
