import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Refreshes the Supabase session on every page request and keeps the (app)
 * routes behind the login wall.
 *
 * With no Supabase keys in .env.local the middleware is a no-op: the demo build
 * behaves exactly as it did before.
 */

const PROTECTED = ["/dashboard", "/problems", "/history", "/barista", "/placement"];

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // The refreshed tokens have to reach both the request (so this render
        // sees them) and the browser (so the next request does).
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let signedIn = false;
  try {
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
  } catch {
    // The session check itself failed (bad config, network). Do not turn every
    // page into a 500: render it and let the page decide what to show.
    return response;
  }

  const { pathname } = request.nextUrl;
  const needsAuth = PROTECTED.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (!signedIn && needsAuth) {
    const redirect = request.nextUrl.clone();
    redirect.pathname = "/auth";
    redirect.search = "";
    return NextResponse.redirect(redirect);
  }

  return response;
}

export const config = {
  // Pages only: static assets and /api routes are skipped (the routes check the
  // session themselves where it matters).
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
