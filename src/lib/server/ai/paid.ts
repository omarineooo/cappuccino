import { createAdminClient } from "@/lib/supabase/admin";
import { envLimit, rateLimit } from "../limits.ts";
import { PublicError } from "../public-error.ts";
import { BudgetError, reserve, spend } from "./budget.ts";
import type { Chat } from "./chat.ts";
import { classify, refusal } from "./guard.ts";
import { asReference, credits, lookup } from "./knowledge.ts";
import { AiError, ask, estimateTokens, type AiMessage, type AskOptions } from "./providers.ts";

/** Who pays: the account (or, with no accounts set up, the address) and the address. */
export interface Payer {
  id: string;
  address: string;
}

const DAY = 86_400_000;

/**
 * How often one payer, and the whole site, may ask the tutor. In one place, because chat
 * has two doors (/api/ai/chat and /api/ai): a limit on one of them is not a limit.
 * Returns the seconds to wait, 0 when the question may go ahead.
 */
export const chatLimit = (id: string): number =>
  rateLimit(`aichat:user:${id}`, 8, 60_000) ||
  rateLimit(`aichatday:${id}`, envLimit("AI_USER_DAILY_LIMIT", 150), DAY) ||
  rateLimit("aichatsite", envLimit("AI_DAILY_LIMIT", 3000), DAY);

/** Reserves the worst case, calls the model, charges the real cost. */
export async function paidAsk(payer: Payer, messages: AiMessage[], options: AskOptions & { signal: AbortSignal; once?: boolean }) {
  const worst = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0) + options.maxTokens;
  const held = await reserve(createAdminClient(), payer.id, payer.address, worst, options.once);
  return spend(held, options.signal, () => ask(messages, options));
}

/** What the filter costs at most: its instructions, the messages and one word. */
const FILTER_TOKENS = 900;

/**
 * One chat answer behind the safety filter. Both run at the same time, so the
 * filter costs no extra waiting: the text is held back until the decision is in.
 */
export async function tutorAnswer(payer: Payer, { opening, turns, asked }: Chat, options: { signal: AbortSignal; totalMs?: number; onText: (text: string) => void }) {
  const maxTokens = 700;
  const sources = await lookup(turns.at(-1)?.content ?? "", payer.id, options.signal);
  const messages = [...opening, ...(sources.length ? [{ role: "user" as const, content: asReference(sources) }] : []), ...turns];
  const worst = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0) + maxTokens + FILTER_TOKENS + estimateTokens(asked);
  const held = await reserve(createAdminClient(), payer.id, payer.address, worst);

  return spend(held, options.signal, async () => {
    const stop = new AbortController();
    let waiting: string | null = "";
    const writing = ask(messages, {
      maxTokens,
      totalMs: options.totalMs,
      signal: AbortSignal.any([options.signal, stop.signal]),
      onText: (text) => {
        if (waiting === null) options.onText(text);
        else waiting += text;
      },
    }).then(
      (answer) => ({ tokens: answer.tokens, error: null }),
      (error: unknown) => ({ tokens: error instanceof AiError ? error.tokens : 0, error }),
    );

    const { decision, tokens } = await classify(asked, options.signal);
    if (decision !== "practice") {
      stop.abort();
      const cut = await writing;
      options.onText(refusal(decision, asked));
      // A refused message is not free: the prompt was sent either way.
      return { tokens: tokens + Math.max(cut.tokens, worst - maxTokens - FILTER_TOKENS) };
    }
    if (waiting) options.onText(waiting);
    waiting = null;
    const done = await writing;
    if (done.error) throw done.error instanceof AiError ? new AiError(done.error.message, done.tokens + tokens) : done.error;
    if (sources.length) options.onText(credits(sources, /[\u0600-\u06ff]/.test(asked)));
    return { tokens: done.tokens + tokens };
  });
}

/** Our own messages reach the student; provider errors stay in the log. */
export function explain(error: unknown): never {
  if (error instanceof BudgetError) throw new PublicError(error.message);
  if (error instanceof AiError) throw new PublicError("Barista is busy right now. Try again in a minute.");
  throw error;
}

/** Open answers per payer: two at a time, so nobody holds every provider connection. */
const talking = new Map<string, number>();

export function startTalking(id: string): (() => void) | null {
  const open = talking.get(id) ?? 0;
  if (open >= 2) return null;
  talking.set(id, open + 1);
  return () => {
    const left = (talking.get(id) ?? 1) - 1;
    if (left > 0) talking.set(id, left);
    else talking.delete(id);
  };
}
