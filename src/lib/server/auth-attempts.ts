import { clientIp, ipKey, rateLimit, refund } from "./limits.ts";

/**
 * Caps failed sign-in checks per address BEFORE Supabase Auth is called.
 *
 * Supabase counts /verify (360 an hour) and /token (1800 an hour) by IP, and every
 * call made here comes from this server's one IP: without a cap, one visitor with
 * made-up tokens uses up the sign-ins of everybody.
 *
 * Only failures count, so a whole lab behind one address is not slowed down.
 */
const WINDOW = 10 * 60_000;
const FAILURES = {
  /** Emailed links (/verify): at most a third of Supabase's hourly quota. */
  link: 20,
  /** OAuth codes (/token). */
  code: 60,
  /** Session cookies on pages (/user, and /token when expired). */
  session: 60,
  /** Session cookies on API routes (the same calls as on pages). */
  api: 60,
  /** Bearer tokens sent to /api/auth/login-event (/user). */
  bearer: 60,
} as const;

/** Is there a Supabase session cookie (possibly split in numbered parts)? */
export const hasSessionCookie = (cookies: { name: string }[]): boolean => cookies.some(({ name }) => /^sb-.+-auth-token(\.\d+)?$/.test(name));

/** Did Supabase really refuse this, or was it just unreachable or busy? */
function refused(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && status >= 400 && status < 500 && status !== 429;
}

/**
 * Call before asking Supabase. `wait` > 0: do not ask, try again in that many
 * seconds. Otherwise call `done(error)` with the outcome: the attempt is counted up
 * front (so a parallel burst cannot slip through) and given back unless refused.
 */
export function authAttempt(headers: Headers, kind: keyof typeof FAILURES): { wait: number; done: (error: unknown) => void } {
  const key = `auth-${kind}:${ipKey(clientIp(headers))}`;
  const wait = rateLimit(key, FAILURES[kind], WINDOW);
  return {
    wait,
    done: (error) => {
      if (!wait && !refused(error)) refund(key);
    },
  };
}
