"use client";

import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { deviceLabel } from "@/lib/supabase/device";
import { captchaToken } from "@/lib/turnstile";
import { USERNAME_RE } from "@/lib/username";
import type { UserProfile } from "@/lib/types";
import type { AuthService, OAuthProvider, SignUpInput, SignUpResult } from "../contracts";
import { AuthError } from "../errors";
import { detailsToClaim, packSignupForm, passwordIsOurs, SIGNUP_COOKIE, SIGNUP_FORM_COOKIE, type SignupForm } from "@/lib/signup-key";
import { mapProfileRow, mapUserFallback, type ProfileRow } from "./map";

/**
 * Supabase Auth: real accounts, unique usernames, a 6-digit code emailed at
 * sign-up, and one login_events row per sign-in.
 *
 * The email confirmation template must print {{ .Token }} for the code to
 * arrive — see docs/supabase-setup.md.
 */

function requireClient() {
  const sb = getSupabase();
  if (!sb) throw new AuthError("not_configured");
  return sb;
}

/**
 * Which sign-in providers this Supabase project has switched on.
 *
 * The project's own settings endpoint answers this, and the anon key is the only
 * key a browser may hold. A provider that is off must never be offered: pressing
 * its button would leave the page for a raw JSON error from Supabase.
 *
 * Returns null when the answer could not be read (no keys, offline, an older
 * server): callers keep every button as it is, exactly as before this existed.
 */
export async function enabledProviders(): Promise<Set<OAuthProvider> | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  try {
    const response = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
      // One answer per page load is enough, and a stale list is harmless: the
      // provider still refuses a sign-in it has switched off.
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { external?: Record<string, unknown> } | null;
    const external = data?.external;
    if (!external) return null;

    const on = new Set<OAuthProvider>();
    if (external.google === true) on.add("google");
    if (external.github === true) on.add("github");
    return on;
  } catch {
    return null;
  }
}

type SupaError = { message?: string; code?: string; status?: number } | null;

function mapAuthError(error: SupaError): AuthError {
  const message = error?.message ?? "";
  const code = error?.code ?? "";

  if (/database error saving new user/i.test(message)) return new AuthError("username_taken", message);
  if (code === "captcha_failed" || /captcha/i.test(message)) return new AuthError("captcha", message);
  if (code === "invalid_credentials" || /invalid login credentials/i.test(message)) return new AuthError("invalid_credentials", message);
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message)) return new AuthError("email_not_confirmed", message);
  if (code === "user_already_exists" || /already registered|already exists/i.test(message)) return new AuthError("email_exists", message);
  if (code === "otp_expired" || /expired/i.test(message)) return new AuthError("code_expired", message);
  if (/token has expired or is invalid|invalid token|invalid otp/i.test(message)) return new AuthError("invalid_code", message);
  // The project's mail quota, not the user's tries: tell them to use a password.
  if (/email rate limit|over_email_send_rate_limit/i.test(`${code} ${message}`)) return new AuthError("email_limit", message);
  if (error?.status === 429 || /rate limit|too many requests|only request this after/i.test(message)) return new AuthError("rate_limited", message);
  if (code === "weak_password" || /password should be|weak password|known to be weak/i.test(message)) return new AuthError("weak_password", message);
  if (/unique|duplicate key/i.test(message)) return new AuthError("username_taken", message);
  return new AuthError("unknown", message);
}

async function fetchProfileRow(userId: string): Promise<ProfileRow | null> {
  const sb = requireClient();
  const { data, error } = await sb.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) return null;
  return (data as ProfileRow | null) ?? null;
}

/**
 * The sign-up trigger creates the profile row. This is the safety net for a
 * project where the trigger was never installed: it creates the row from the
 * metadata the sign-up sent, and reports a taken username clearly.
 */
async function ensureProfile(user: User): Promise<ProfileRow | null> {
  const existing = await fetchProfileRow(user.id);
  if (existing) return existing;

  const sb = requireClient();
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const username = typeof meta.username === "string" ? meta.username.trim().toLowerCase() : "";
  const name = typeof meta.name === "string" ? meta.name.trim() : "";

  const { data, error } = await sb
    .from("profiles")
    .insert({
      id: user.id,
      username: username && USERNAME_RE.test(username) ? username : null,
      name: name || (user.email ?? "").split("@")[0] || "",
      cf_handle: typeof meta.cf_handle === "string" && meta.cf_handle ? meta.cf_handle : null,
    })
    .select("*")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") throw new AuthError("username_taken", error.message);
    return null;
  }
  return (data as ProfileRow | null) ?? null;
}

/**
 * Writes one login_events row. Prefers the server route, which knows the real
 * IP; falls back to a direct insert (allowed by RLS for your own row) when the
 * service role key is not configured. Never throws: sign-in must not fail
 * because history could not be written.
 */
async function recordLogin(method: "password" | "code" | "oauth"): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;

  try {
    const { data } = await sb.auth.getSession();
    const session = data.session;
    if (!session) return;

    try {
      const res = await fetch("/api/auth/login-event", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ method }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (json?.ok) return;
    } catch {
      /* fall through to the direct insert */
    }

    await sb.from("login_events").insert({
      user_id: session.user.id,
      method,
      device: typeof navigator === "undefined" ? null : deviceLabel(navigator.userAgent),
    });
  } catch {
    /* history is best effort */
  }
}

function setCookie(name: string, value: string, maxAge: number): void {
  document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
}

const readCookie = (name: string) => new RegExp(`(?:^|; )${name}=([^;]+)`).exec(document.cookie)?.[1];

/** Remembers this sign-up, also for /auth/callback when the email carries a link. */
function rememberSignup(form: SignupForm): string {
  const key = crypto.randomUUID();
  setCookie(SIGNUP_COOKIE, key, 86_400);
  // Shorter: it names the student, and computers are shared.
  setCookie(SIGNUP_FORM_COOKIE, packSignupForm(form), 7_200);
  return key;
}

const signupKey = () => readCookie(SIGNUP_COOKIE);

/**
 * Puts the student's own name and username on an account that somebody else registered
 * first. Never throws: the student is in, and the name can be changed in the profile.
 */
async function claimDetails(user: User): Promise<void> {
  const typed = detailsToClaim(user, signupKey(), readCookie(SIGNUP_FORM_COOKIE));
  setCookie(SIGNUP_FORM_COOKIE, "", 0);
  if (!typed) return;
  const { error } = await requireClient().rpc("claim_profile", { p_username: typed.username, p_name: typed.name });
  if (error) console.warn("[auth] sign-up details not saved", error.code);
}

/**
 * Where an emailed link lands. Supabase's default emails carry a link rather
 * than the 6-digit code (the code needs a custom template, which needs custom
 * SMTP): the link goes through /auth/callback, so either path signs in.
 */
function emailRedirect(): string | undefined {
  return typeof window === "undefined" ? undefined : `${window.location.origin}/auth/callback?next=/dashboard`;
}

/** Deletes the session cookies (sb-<project>-auth-token, .0, .1 …) without asking the server. */
function forgetSession(): void {
  for (const cookie of document.cookie.split("; ")) {
    const name = cookie.split("=", 1)[0];
    if (/^sb-.+-auth-token/.test(name)) document.cookie = `${name}=; path=/; max-age=0`;
  }
}

function toProfile(user: User, row: ProfileRow | null): UserProfile {
  return row ? { ...mapProfileRow(row), email: row.email ?? user.email ?? "" } : mapUserFallback(user);
}

export const supabaseAuth: AuthService = {
  isLive: true,
  requiresEmailCode: true,

  async isUsernameAvailable(username) {
    const clean = username.trim().toLowerCase();
    if (!USERNAME_RE.test(clean)) return false;
    const sb = getSupabase();
    if (!sb) return true;

    const { data, error } = await sb.rpc("username_available", { candidate: clean });
    // If the SQL helper is missing, let the unique index decide at sign-up.
    if (error) return true;
    return data === true;
  },

  async signUp(input: SignUpInput): Promise<SignUpResult> {
    const sb = requireClient();
    const username = input.username.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();

    if (!USERNAME_RE.test(username)) throw new AuthError("username_invalid");
    if (!(await this.isUsernameAvailable(username))) throw new AuthError("username_taken");

    const { data, error } = await sb.auth.signUp({
      email,
      password: input.password,
      options: {
        captchaToken: await captchaToken(),
        emailRedirectTo: emailRedirect(),
        data: {
          signup_key: rememberSignup({ email, username, name: input.name.trim() }),
          username,
          name: input.name.trim(),
          cf_handle: input.cfHandle?.trim() || null,
        },
      },
    });

    if (error) throw mapAuthError(error);
    if (!data.user) throw new AuthError("unknown", "No user returned");

    // With email confirmation on, Supabase answers an existing address with a
    // user that has no identities, so the address is never revealed.
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new AuthError("email_exists");
    }

    if (data.session) {
      const row = await ensureProfile(data.user);
      await recordLogin("code");
      return { status: "signed_in", user: toProfile(data.user, row) };
    }

    return { status: "verify", email };
  },

  async verifySignUpCode(email, code, password) {
    const sb = requireClient();
    const token = code.replace(/\D/g, "");

    const { data, error } = await sb.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token,
      type: "signup",
    });
    if (error) throw mapAuthError(error);
    if (!data.user) throw new AuthError("invalid_code");

    if (!passwordIsOurs(data.user.user_metadata, signupKey())) {
      // Somebody registered this address first: their password must not stay.
      const { error: kept } = await sb.auth.updateUser({ password });
      if (kept && kept.code !== "same_password") {
        await sb.auth.signOut();
        throw mapAuthError(kept);
      }
      // A new password closes the stranger's sessions by itself; an unchanged one does not.
      if (kept) await sb.auth.signOut({ scope: "others" });
    }
    await claimDetails(data.user);

    const row = await ensureProfile(data.user);
    await recordLogin("code");
    return toProfile(data.user, row);
  },

  async resendSignUpCode(email) {
    const sb = requireClient();
    const { error } = await sb.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: emailRedirect(), captchaToken: await captchaToken() },
    });
    if (error) throw mapAuthError(error);
  },

  async sendSignInCode(email) {
    const sb = requireClient();
    // shouldCreateUser: false — a code is a way into an existing account, not a
    // second sign-up path that skips the username.
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: false, emailRedirectTo: emailRedirect(), captchaToken: await captchaToken() },
    });
    if (error) {
      // Supabase answers an unknown address with "Signups not allowed for otp".
      if (/signups? not allowed|user not found/i.test(error.message ?? "")) throw new AuthError("invalid_credentials", error.message);
      throw mapAuthError(error);
    }
    return {};
  },

  async verifySignInCode(email, code) {
    const sb = requireClient();
    const { data, error } = await sb.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.replace(/\D/g, ""),
      type: "email",
    });
    if (error) throw mapAuthError(error);
    if (!data.user) throw new AuthError("invalid_code");
    await claimDetails(data.user);
    const row = await ensureProfile(data.user);
    await recordLogin("code");
    return toProfile(data.user, row);
  },

  async signInWithProvider(provider: OAuthProvider, next = "/dashboard") {
    const sb = requireClient();
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) throw mapAuthError(error);
  },

  async signIn(email, password) {
    const sb = requireClient();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
      options: { captchaToken: await captchaToken() },
    });
    if (error) throw mapAuthError(error);
    if (!data.user) throw new AuthError("unknown");

    await recordLogin("password");
    const row = await fetchProfileRow(data.user.id);
    return toProfile(data.user, row);
  },

  async currentUser() {
    const sb = getSupabase();
    if (!sb) return null;
    try {
      const { data } = await sb.auth.getSession();
      if (!data.session?.user) return null;
      const row = await fetchProfileRow(data.session.user.id);
      return toProfile(data.session.user, row);
    } catch {
      return null;
    }
  },

  /**
   * Verifies the current password by signing in with it, then sets the new one.
   * Supabase has no "check password" endpoint, and signing in again keeps the
   * same session, so the user stays where they are.
   */
  async changePassword(currentPassword, newPassword) {
    const sb = requireClient();

    const { data: sessionData } = await sb.auth.getSession();
    const email = sessionData.session?.user.email;
    if (!email) throw new AuthError("not_configured", "No signed-in session");

    const { error: verifyError } = await sb.auth.signInWithPassword({
      email,
      password: currentPassword,
      options: { captchaToken: await captchaToken() },
    });
    if (verifyError) throw mapAuthError(verifyError);

    const { error } = await sb.auth.updateUser({ password: newPassword, current_password: currentPassword });
    if (error) throw mapAuthError(error);
  },

  async signOut() {
    const sb = getSupabase();
    if (!sb) return;
    // Supabase keeps the session in this browser when its server does not answer. On a
    // shared computer the next student would then be inside this account.
    const asked = await Promise.race([
      sb.auth.signOut().catch((error: unknown) => ({ error })),
      new Promise<{ error: unknown }>((resolve) => setTimeout(() => resolve({ error: "timeout" }), 5_000)),
    ]);
    if (asked.error) forgetSession();
  },
};
