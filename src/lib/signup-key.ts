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
