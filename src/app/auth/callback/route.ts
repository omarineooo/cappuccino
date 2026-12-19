import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/server/limits";
import { safeNext } from "@/lib/server/safe-next";
import { deviceLabel } from "@/lib/supabase/device";

/**
 * A path only, never a host: behind a proxy the server's own idea of its address
 * is "localhost:3000", and a student must not be sent there.
 */
const goTo = (path: string) => new NextResponse(null, { status: 307, headers: { location: path } });

/**
 * Google / GitHub return here with ?code=… after consent. The code is traded for
 * a session (PKCE: the verifier waits in a cookie set when the flow started) and
 * the student lands where they were going. Any failure goes back to /auth with
 * an error flag, never to a blank page.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  // Email links from a template that uses {{ .TokenHash }} arrive this way instead.
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const next = safeNext(searchParams.get("next"));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const fail = goTo("/auth?error=oauth");
  if (!url || !key || (!code && !tokenHash)) return fail;

  const response = goTo(next);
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
