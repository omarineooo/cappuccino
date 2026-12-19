import { isIP } from "node:net";

/**
 * Dependency-free request guards for the API routes (tested in tests/limits.test.mjs).
 *
 * The limiter lives in this process's memory: right for one server, not shared
 * between several. Move the counters to Redis/Postgres before scaling out.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * One map per key family (the part before the first ":"). Anyone can create "ip:"
 * and "cf:" keys, so they must not be able to push out a signed-in user's daily
 * quota by filling a shared map.
 */
const families = new Map<string, Map<string, Bucket>>();
const MAX_BUCKETS = 20_000;

/** Fixed window. Returns 0 when allowed, otherwise the seconds to wait. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): number {
  const family = key.split(":", 1)[0];
  let buckets = families.get(family);
  if (!buckets) families.set(family, (buckets = new Map()));

  const bucket = buckets.get(key);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= limit) return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    bucket.count += 1;
    return 0;
  }

  if (buckets.size >= MAX_BUCKETS) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    // Still full: drop the oldest entry so memory stays bounded.
    if (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value as string);
  }
  buckets.set(key, { count: 1, resetAt: now + windowMs });
  return 0;
}

/** Gives back one use taken by rateLimit, for limits that count only failures. */
export function refund(key: string): void {
  const bucket = families.get(key.split(":", 1)[0])?.get(key);
  if (bucket && bucket.count > 0) bucket.count -= 1;
}

/**
 * The caller's address as seen by our own proxy. Everything to the left of the
 * entry our proxy appended is written by the client, so it is never trusted.
 * TRUSTED_PROXY_HOPS = how many proxies sit in front of Next (default 1).
 */
export function clientIp(headers: Headers, hops = Number(process.env.TRUSTED_PROXY_HOPS) || 1): string | null {
  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const candidate = chain[chain.length - hops] ?? "";
  return isIP(candidate) ? candidate : null;
}

/**
 * What to count an address as. One IPv6 customer owns at least a whole /64, so
 * limiting single IPv6 addresses limits nothing.
 */
export function ipKey(ip: string | null): string {
  if (!ip) return "unknown";
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (isIP(ip) !== 6) return ip;
  const [head, tail] = ip.toLowerCase().split("%")[0].split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":")}::/64`;
}

/** A positive whole number from the environment, or the fallback. */
export function envLimit(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export type BodyResult = { ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415; message: string };

/** Reads a JSON body and stops as soon as it passes maxBytes. */
export async function readJson(request: Request, maxBytes: number): Promise<BodyResult> {
  // A JSON content type cannot be sent cross-site without a CORS preflight.
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) {
    return { ok: false, status: 415, message: "The request body must be application/json." };
  }
  const tooLarge = { ok: false, status: 413, message: "The request is too large." } as const;
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return tooLarge;
  if (!request.body) return { ok: false, status: 400, message: "The request body must be JSON." };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return tooLarge;
    }
    chunks.push(value);
  }

  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { ok: false, status: 400, message: "The request body must be JSON." };
  }
}
