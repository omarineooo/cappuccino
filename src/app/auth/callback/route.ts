import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/server/limits";
import { isVerifierCookie, safeNext } from "@/lib/server/safe-next";
import { detailsToClaim, justConfirmed, passwordIsOurs, SIGNUP_COOKIE, SIGNUP_FORM_COOKIE } from "@/lib/signup-key";
import { deviceLabel } from "@/lib/supabase/device";
import { authAttempt } from "@/lib/server/auth-attempts";

/**
 * A path only, never a host: behind a proxy the server's own idea of its address
 * is "localhost:3000", and a student must not be sent there.
 */
const goTo = (path: string) => new NextResponse(null, { status: 307, headers: { location: path, "cache-control": "private, no-store" } });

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

  // A token_hash works in any browser, so somebody could send a link that signs a
  // student in to the sender's account. Accept it only where a sign-in was started:
  // that leaves the PKCE verifier cookie, which ?code= needs as well.
  const started = request.cookies.getAll().filter(({ name }) => isVerifierCookie(name));
  if (!code && !started.length) return fail;

  const response = goTo(next);
  // The 6-digit code and the password go straight to Supabase, so they still work
  // for a student whose address is over the limit.
  // Before createServerClient, which calls Supabase itself for an expired session.
  const attempt = authAttempt(request.headers, code ? "code" : "link");
  if (attempt.wait) return fail;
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
  attempt.done(error);
  if (error || !data.user) return fail;
  // One start, one sign-in: verifyOtp does not use the verifier up.
  if (!code) started.forEach(({ name }) => response.cookies.delete(name));

  // The link just confirmed this address, but somebody else registered it first: drop
  // their password. The student signs in with an emailed code from then on.
  const { user } = data;
  // Their name and username go too, while this session is still open.
  const typed = detailsToClaim(user, request.cookies.get(SIGNUP_COOKIE)?.value, request.cookies.get(SIGNUP_FORM_COOKIE)?.value);
  if (typed) {
    const { error: unsaved } = await supabase.rpc("claim_profile", { p_username: typed.username, p_name: typed.name });
    if (unsaved) console.warn("[auth] sign-up details not saved", unsaved.code);
  }
  response.cookies.delete(SIGNUP_FORM_COOKIE);
  if (justConfirmed(user.email_confirmed_at) && user.app_metadata?.provider === "email" && !passwordIsOurs(user.user_metadata, request.cookies.get(SIGNUP_COOKIE)?.value)) {
    const password = `${randomUUID()}Aa1!`;
    const { error: kept } = await supabase.auth.updateUser({ password });
    if (kept) {
      // "Require current password" also covers a session that came from a link. The server
      // can still do it, but that ends every session, this one too: back to the sign-in page.
      const removed = await createAdminClient()?.auth.admin.updateUserById(user.id, { password });
      if (!removed || removed.error) console.error("[auth] a stranger's password could not be removed", removed?.error?.code ?? "no service key");
      return fail;
    }
  }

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
