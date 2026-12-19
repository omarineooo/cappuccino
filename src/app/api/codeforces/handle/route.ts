import { tooMany } from "@/lib/server/guard";
import { clientIp, rateLimit } from "@/lib/server/limits";

/**
 * GET /api/codeforces/handle?handle=xxx
 *
 * Looks a handle up on the public Codeforces API from the server, so the
 * browser never deals with Codeforces' rate limits, redirects or a slow
 * connection hanging the UI. Codeforces allows one request every two seconds
 * per IP, so answers are cached and calls are limited per visitor and in total.
 * No sign-in: the sign-up form uses it before an account exists.
 *
 * Answers:
 *   200 { found: true, handle, rating }   rating is null when never rated
 *   404 { found: false, reason: "not-found" }
 *   400 { found: false, reason: "invalid" }
 *   502 / 504 { found: false, reason: "upstream" | "network" }
 */

const HANDLE_RE = /^[A-Za-z0-9_.-]{1,32}$/;

type Answer = { status: 200 | 404; body: Record<string, unknown> };

const TTL_MS = 600_000;
const MAX_CACHED = 1_000;
const cache = new Map<string, { answer: Answer; until: number }>();

function remember(handle: string, answer: Answer): Response {
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string);
  cache.set(handle.toLowerCase(), { answer, until: Date.now() + TTL_MS });
  return Response.json(answer.body, { status: answer.status });
}

export async function GET(request: Request) {
  const handle = (new URL(request.url).searchParams.get("handle") ?? "").trim();

  if (!HANDLE_RE.test(handle)) {
    return Response.json({ found: false, reason: "invalid" }, { status: 400 });
  }

  const wait = rateLimit(`cf:${clientIp(request.headers) ?? "unknown"}`, 15, 60_000);
  if (wait) return tooMany(wait);

  const hit = cache.get(handle.toLowerCase());
  if (hit && hit.until > Date.now()) return Response.json(hit.answer.body, { status: hit.answer.status });

  // Codeforces' own ceiling for this server.
  const busy = rateLimit("cf:upstream", 30, 60_000);
  if (busy) return tooMany(busy);

  let response: Response;
  try {
    response = await fetch(`https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`, {
      headers: { "user-agent": "Cappuccino/0.1 (ICPC practice site)" },
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    return Response.json({ found: false, reason: "network" }, { status: 504 });
  }

  // Codeforces answers an unknown handle with HTTP 400 and a JSON body, and a
  // rate limit with HTTP 429, so the body decides, not the status code.
  type CfPayload = { status?: string; comment?: string; result?: Record<string, unknown>[] };
  let payload: CfPayload | null = null;
  try {
    payload = (await response.json()) as CfPayload;
  } catch {
    payload = null;
  }

  const user = payload?.status === "OK" ? payload.result?.[0] : undefined;
  if (user) {
    return remember(handle, {
      status: 200,
      body: {
        found: true,
        handle: typeof user.handle === "string" ? user.handle : handle,
        rating: typeof user.rating === "number" ? user.rating : null,
      },
    });
  }

  const comment = typeof payload?.comment === "string" ? payload.comment : "";
  if (/not found/i.test(comment)) {
    return remember(handle, { status: 404, body: { found: false, reason: "not-found" } });
  }
  if (/limit exceeded/i.test(comment) || response.status === 429) {
    return Response.json({ found: false, reason: "rate-limited" }, { status: 429 });
  }
  if (!response.ok) {
    return Response.json({ found: false, reason: "upstream" }, { status: 502 });
  }

  return Response.json({ found: false, reason: "not-found" }, { status: 404 });
}
