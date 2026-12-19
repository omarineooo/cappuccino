import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/server/limits";
import { deviceLabel } from "@/lib/supabase/device";

/**
 * Google / GitHub return here with ?code=… after consent. The code is traded for
 * a session (PKCE: the verifier waits in a cookie set when the flow started) and
 * the student lands where they were going. Any failure goes back to /auth with
 * an error flag, never to a blank page.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  // Email links from a template that uses {{ .TokenHash }} arrive this way instead.
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const nextParam = searchParams.get("next") ?? "/dashboard";
  // Only same-site paths: "//evil.com" or "https://…" would be an open redirect.
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/\\") ? nextParam : "/dashboard";

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const fail = NextResponse.redirect(new URL("/auth?error=oauth", origin));
  if (!url || !key || (!code && !tokenHash)) return fail;

  const response = NextResponse.redirect(new URL(next, origin));
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const EMAIL_TYPES = new Set(["signup", "magiclink", "email", "recovery", "invite", "email_change"]);
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : otpType && EMAIL_TYPES.has(otpType)
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: otpType as "signup" | "magiclink" | "email" | "recovery" | "invite" | "email_change" })
      : { data: { user: null }, error: new Error("bad link") };
  if (error || !data.user) return fail;

  // Sign-in history, like the email paths. Best effort: never blocks the login.
  const admin = createAdminClient();
  if (admin) {
    const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 400);
    await admin
      .from("login_events")
      .insert({ user_id: data.user.id, method: data.user.app_metadata?.provider && data.user.app_metadata.provider !== "email" ? "oauth" : "code", device: deviceLabel(userAgent), user_agent: userAgent || null, ip: clientIp(request.headers) })
      .then(
        () => undefined,
        () => undefined,
      );
  }
  return response;
}
