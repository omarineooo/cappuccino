import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { authAttempt, hasSessionCookie } from "./auth-attempts";
import { clientIp, ipKey, rateLimit } from "./limits";
import { jsonError } from "./sse";

/** Server-only checks shared by the API routes that cost money or CPU. */

export function tooMany(seconds: number): Response {
  const response = jsonError(429, "rate_limited", "Too many requests. Wait a moment and try again.");
  response.headers.set("retry-after", String(seconds));
  return response;
}

/**
 * Same-site, signed-in callers only. Fails closed: with no Supabase configured
 * there is no way to know who is calling, so the route stays off.
 */
export async function requireUser(request: Request, perAddress = 300, family = "ip"): Promise<User | Response> {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return jsonError(403, "forbidden", "Cross-site requests are not allowed.");

  // Generous on purpose: a whole lab can share one address.
  const wait = rateLimit(`${family}:${ipKey(clientIp(request.headers))}`, perAddress, 60_000);
  if (wait) return tooMany(wait);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return jsonError(503, "unavailable", "This service is not available right now.");

  const cookies = parseCookieHeader(request.headers.get("cookie") ?? "").map(({ name, value }) => ({ name, value: value ?? "" }));
  const attempt = hasSessionCookie(cookies) ? authAttempt(request.headers, "api") : null;

  const supabase = createServerClient(url, key, {
    global: {
      // Too many made-up sessions from this address: stop refreshing expired ones,
      // which has a quota shared by the whole site. A valid session still works.
      fetch: (input, init) =>
        attempt?.wait && String(input).includes("/auth/v1/token")
          ? Promise.resolve(Response.json({ message: "Too many attempts." }, { status: 401 }))
          : fetch(input, init),
    },
    cookies: {
      getAll: () => cookies,
      setAll: () => {
        // The middleware refreshes the session; an API call never rotates it.
      },
    },
  });

  try {
    const { data, error } = await supabase.auth.getUser();
    attempt?.done(error);
    if (data.user) return data.user;
  } catch {
    attempt?.done(null);
    // Treated as signed out below.
  }
  return jsonError(401, "unauthenticated", "Sign in first.");
}
