import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { authAttempt, hasSessionCookie } from "@/lib/server/auth-attempts";

/**
 * Refreshes the Supabase session on every document request and keeps the (app)
 * routes behind the login wall. Segment requests (soft navigation, prefetch) are
 * left alone: see asksForSegment below.
 *
 * With no Supabase keys in .env.local the middleware is a no-op: the demo build
 * behaves exactly as it did before.
 */

const PROTECTED = ["/dashboard", "/problems", "/history", "/barista", "/path", "/placement", "/profile"];

/**
 * A soft navigation or a prefetch asks Next for one route segment, not a document:
 * the `rsc` and `next-router-prefetch` headers are how it says so.
 */
function asksForSegment(request: NextRequest): boolean {
  return request.headers.get("rsc") === "1" || request.headers.get("next-router-prefetch") !== null;
}

/** The sign-in page, which brings the student back to this page afterwards. */
function toSignIn(request: NextRequest) {
  const redirect = request.nextUrl.clone();
  redirect.pathname = "/auth";
  redirect.search = "";
  redirect.searchParams.set("next", request.nextUrl.pathname);
  const away = NextResponse.redirect(redirect);
  away.headers.set("cache-control", "private, no-store");
  return away;
}

/**
 * HTTPS only in production. The host (Railway) ends TLS and says how the visitor
 * came in with x-forwarded-proto; plain http gets a permanent redirect, and HSTS
 * (next.config.ts) keeps the browser on https afterwards. Local runs are left alone.
 */
function toHttps(request: NextRequest): NextResponse | null {
  if (process.env.NODE_ENV !== "production") return null;
  if (request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() !== "http") return null;
  const host = request.nextUrl.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return null;
  const secure = request.nextUrl.clone();
  secure.protocol = "https:";
  secure.port = "";
  return NextResponse.redirect(secure, 308);
}

export async function proxy(request: NextRequest) {
  const insecure = toHttps(request);
  if (insecure) return insecure;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return NextResponse.next();

  // The document request that loaded the app already passed the check below, and a
  // page holds no private data (RLS and the API routes guard it), so a segment
  // request skips it. This is the call that made every navigation wait on Supabase.
  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  if (asksForSegment(request)) {
    // Still no way in without any session at all: a link click from the landing
    // page to /problems used to open it signed out. Reading the cookie names costs
    // nothing; a forged cookie gets past here but not past the API routes.
    // A prefetch is let through: a redirect stored in the router's cache would send a
    // student who signs in a moment later back to /auth. The page stays empty for a
    // visitor anyway (RequireUser).
    const prefetch = request.headers.get("next-router-prefetch") !== null;
    if (needsAuth && !prefetch && !hasSessionCookie(request.cookies.getAll())) return toSignIn(request);
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  // Without a session cookie Supabase is never asked, so there is nothing to count.
  const attempt = hasSessionCookie(request.cookies.getAll()) ? authAttempt(request.headers, "session") : null;
  // Too many made-up sessions from this address: open the page without asking. Pages
  // hold no private data (RLS and the API routes guard it), and turning the request
  // away would let one student lock out everybody behind the same address.
  // This comes before createServerClient, which refreshes an expired session itself.
  if (attempt?.wait) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // The refreshed tokens have to reach both the request (so this render
        // sees them) and the browser (so the next request does).
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Pages are static, so Next marks them "keep for a year in shared caches". With a
        // session in the answer, a cache would hand this account to the next visitor.
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  let signedIn = false;
  try {
    // getClaims() checks the access token itself: the signing keys are cached, so the
    // common case costs no request. It still refreshes a token that is about to
    // expire, which is what keeps the cookie in setAll above useful. getUser() asked
    // the auth server on every single request, document or not.
    const { data, error } = await supabase.auth.getClaims();
    attempt?.done(error);
    signedIn = Boolean(data?.claims);
  } catch {
    attempt?.done(null);
    // The session check itself failed (bad config, network). Do not turn every
    // page into a 500: render it and let the page decide what to show.
    return response;
  }

  if (!signedIn && needsAuth) {
    const away = toSignIn(request);
    // Keep whatever the session check changed (e.g. cleared an expired cookie).
    response.cookies.getAll().forEach((cookie) => away.cookies.set(cookie));
    away.headers.set("cache-control", "private, no-store");
    return away;
  }

  return response;
}

export const config = {
  // The protected routes are listed by name so that a dot in the path (an id such
  // as "a.b") cannot skip the check. The last entry is every other page: static assets and /api routes are skipped (the routes check the
  // session themselves where it matters).
  matcher: [
    "/dashboard/:path*",
    "/problems/:path*",
    "/history/:path*",
    "/barista/:path*",
    "/path/:path*",
    "/placement/:path*",
    "/profile/:path*",
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
