import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { envLimit } from "../limits.ts";
import { AiError } from "./providers.ts";

/**
 * Daily token budgets: one for the site, one per account, one per address.
 *
 * Tokens are reserved in the database before a model is called and corrected
 * afterwards, so parallel requests, several servers and restarts all see the same
 * number. A request that is cut off keeps its full reservation: hanging up early
 * must never be cheaper than waiting.
 */

export class BudgetError extends Error {}

const day = () => new Date().toISOString().slice(0, 10);

/** Used only when no service key is set (a developer's machine). */
const memory = new Map<string, number>();

function reserveInMemory(date: string, keys: string[], limits: number[], tokens: number): string | null {
  for (const key of memory.keys()) if (!key.startsWith(date)) memory.delete(key);
  const full = keys.findIndex((key, i) => (memory.get(`${date} ${key}`) ?? 0) + tokens > limits[i]);
  if (full !== -1) return keys[full];
  for (const key of keys) memory.set(`${date} ${key}`, (memory.get(`${date} ${key}`) ?? 0) + tokens);
  return null;
}

export interface Reservation {
  settle(actual: number): Promise<void>;
  tokens: number;
}

/**
 * Takes `tokens` from all budgets, or throws BudgetError. Fails closed. `once`: research
 * for a new path, which has its own small budget and leaves the student's day alone.
 */
export async function reserve(db: SupabaseClient | null, userId: string, address: string, tokens: number, once = false): Promise<Reservation> {
  const date = day();
  // The address is hashed: the table does not need to know where people live.
  const place = createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}|${date}|${address}`).digest("hex").slice(0, 32);
  const keys = ["site", `${once ? "research" : "user"}:${userId}`, `ip:${place}`];
  const limits = [
    envLimit("AI_DAILY_TOKENS", 1_000_000),
    once ? envLimit("AI_USER_RESEARCH_TOKENS", 30_000) : envLimit("AI_USER_DAILY_TOKENS", 200_000),
    // Several students can share one address, but not the whole site budget.
    envLimit("AI_IP_DAILY_TOKENS", 500_000),
  ];
  const amount = Math.max(1, Math.ceil(tokens));

  let full: string | null;
  if (db) {
    const { data, error } = await db.rpc("ai_reserve", { p_day: date, p_keys: keys, p_limits: limits, p_tokens: amount });
    if (error) throw new Error(`AI budget could not be read: ${error.message}`);
    full = data as string | null;
  } else {
    full = reserveInMemory(date, keys, limits, amount);
  }
  if (full) {
    throw new BudgetError(
      full === "site" ? "Barista is out of beans for today. Come back tomorrow." : "You used today's Barista limit. It resets at midnight UTC.",
    );
  }

  let settled = false;
  return {
    tokens: amount,
    async settle(actual) {
      if (settled) return;
      settled = true;
      const delta = Math.max(0, Math.ceil(actual)) - amount;
      if (!delta) return;
      if (db) {
        const { error } = await db.rpc("ai_settle", { p_day: date, p_keys: keys, p_delta: delta });
        if (error) console.error("[ai] budget not settled", error.message);
      } else {
        for (const key of keys) memory.set(`${date} ${key}`, Math.max(0, (memory.get(`${date} ${key}`) ?? 0) + delta));
      }
    },
  };
}

/** Runs a model call inside a reservation and charges what it really cost. */
export async function spend<T extends { tokens: number }>(held: Reservation, signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  try {
    const done = await work();
    await held.settle(done.tokens);
    return done;
  } catch (error) {
    await held.settle(signal.aborted || !(error instanceof AiError) ? held.tokens : error.tokens);
    throw error;
  }
}
