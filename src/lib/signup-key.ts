/**
 * Whose password is on a new account?
 *
 * Anybody can register an address they do not own. The account stays unconfirmed,
 * but when the real owner signs up later, Supabase keeps the FIRST password, and
 * the owner's emailed code then opens the account to whoever chose it.
 *
 * So every sign-up carries a random key: on the account (metadata, written only by
 * the first sign-up) and in this browser (a cookie). When they differ after the
 * address is confirmed, the password on the account is a stranger's.
 */
export const SIGNUP_COOKIE = "cappuccino-signup";

/** True when the first sign-up for this account came from this browser. */
export function passwordIsOurs(metadata: Record<string, unknown> | undefined, key: string | undefined): boolean {
  return Boolean(key) && metadata?.signup_key === key;
}

/** Was the address confirmed by what just happened? (Both clocks are servers', two minutes is generous.) */
export function justConfirmed(confirmedAt: string | undefined, now = Date.now()): boolean {
  return Boolean(confirmedAt) && Math.abs(now - Date.parse(confirmedAt as string)) < 120_000;
}

/**
 * What the student typed at sign-up. Supabase keeps the FIRST sign-up's details, like
 * its password, so a stranger's name and username would stay on the account.
 */
export const SIGNUP_FORM_COOKIE = "cappuccino-signup-form";

export interface SignupForm {
  email: string;
  username: string;
  name: string;
}

export const packSignupForm = ({ email, username, name }: SignupForm): string => encodeURIComponent(JSON.stringify([email, username, name.slice(0, 80)]));

/**
 * The details to put on this account, or null to leave it alone: only for the address
 * they were typed for (computers are shared), and only when somebody else's are on it.
 */
export function detailsToClaim(
  user: { email?: string; email_confirmed_at?: string; user_metadata?: Record<string, unknown> },
  key: string | undefined,
  cookie: string | undefined,
  now = Date.now(),
): SignupForm | null {
  if (!cookie || passwordIsOurs(user.user_metadata, key) || !justConfirmed(user.email_confirmed_at, now)) return null;
  try {
    // The server's cookie reader has decoded the value already, document.cookie has not.
    const typed: unknown = JSON.parse(cookie.startsWith("[") ? cookie : decodeURIComponent(cookie));
    if (!Array.isArray(typed) || typed.length !== 3 || !typed.every((part) => typeof part === "string")) return null;
    const [email, username, name] = typed as [string, string, string];
    return email && email === user.email?.toLowerCase() ? { email, username, name } : null;
  } catch {
    return null;
  }
}
