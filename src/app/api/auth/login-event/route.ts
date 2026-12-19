import { createAdminClient } from "@/lib/supabase/admin";
import { authAttempt } from "@/lib/server/auth-attempts";
import { tooMany } from "@/lib/server/guard";
import { clientIp, rateLimit, readJson } from "@/lib/server/limits";
import { deviceLabel } from "@/lib/supabase/device";

/**
 * POST /api/auth/login-event
 *
 * Records one sign-in for the signed-in user. This lives on the server only so
 * the row can carry the real IP from the request headers and the user id can be
 * taken from a verified access token instead of trusted from the browser.
 *
 * Body: { method?: "password" | "code" | "oauth" }
 * Auth: Authorization: Bearer <supabase access token>
 *
 * Answers { ok: true } when the row was written, { ok: false, reason } when it
 * was skipped (no service key, no token) — the client falls back to a direct
 * insert under Row Level Security, so a missing service key never breaks sign-in.
 */

const METHODS = new Set(["password", "code", "oauth"]);

function bearerToken(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (!token) {
    return Response.json({ ok: false, reason: "unauthenticated" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    // Not an error: the browser records the event itself under RLS.
    return Response.json({ ok: false, reason: "not-configured" });
  }

  // A refused caller still signs in: the browser then records the event itself.
  const attempt = authAttempt(request.headers, "bearer");
  if (attempt.wait) return tooMany(attempt.wait);
  const { data, error } = await admin.auth.getUser(token);
  attempt.done(error);
  if (error || !data.user) {
    return Response.json({ ok: false, reason: "invalid-token" }, { status: 401 });
  }

  const wait = rateLimit(`login-event:${data.user.id}`, 10, 60_000);
  if (wait) return tooMany(wait);

  let method = "password";
  const read = await readJson(request, 1_000);
  const sent = read.ok ? (read.value as { method?: unknown } | null)?.method : undefined;
  if (typeof sent === "string" && METHODS.has(sent)) method = sent;

  const userAgent = (request.headers.get("user-agent") ?? "").slice(0, 400);
  const ip = clientIp(request.headers);

  const { error: insertError } = await admin.from("login_events").insert({
    user_id: data.user.id,
    method,
    device: deviceLabel(userAgent),
    user_agent: userAgent || null,
    ip,
  });

  if (insertError) {
    return Response.json({ ok: false, reason: "insert-failed" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
