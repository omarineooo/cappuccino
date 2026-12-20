/**
 * Which Judge0 is on the other side, and what to say when it refuses.
 *
 * Three shapes are supported, in this order of precedence:
 *
 *   RapidAPI (hosted Judge0 CE)   JUDGE0_RAPIDAPI_KEY set
 *     https://judge0-ce.p.rapidapi.com + X-RapidAPI-Key / X-RapidAPI-Host
 *
 *   Self-hosted                   JUDGE0_URL (+ optional JUDGE0_AUTH_TOKEN)
 *     the committee VPS or any Judge0 you run: X-Auth-Token when a token is set
 *
 *   Public Judge0 CE              nothing set (the default)
 *     https://ce.judge0.com, no key, no account. This is what makes the demo
 *     judge for real with an empty .env.local.
 *
 * JUDGE0_URL=off turns judging off and the app falls back to the mock judge,
 * which is what an offline demo wants.
 *
 * Lives in src/lib/server/ because it reads JUDGE0_* keys: never import it from
 * a client component. The browser only learns whether the judge is live,
 * through NEXT_PUBLIC_JUDGE0_ENABLED (see next.config.ts).
 */

export type JudgeMode = "rapidapi" | "self-hosted" | "ce-public";

export interface JudgeEndpoint {
  /** No trailing slash, e.g. https://judge0-ce.p.rapidapi.com */
  base: string;
  /** Sent on every request: RapidAPI keys, or the self-hosted auth token. */
  headers: Record<string, string>;
  mode: JudgeMode;
}

const RAPIDAPI_DEFAULT_HOST = "judge0-ce.p.rapidapi.com";

/** The public Judge0 CE instance: free, keyless, rate limited. */
export const CE_PUBLIC_URL = "https://ce.judge0.com";

/** Values of JUDGE0_URL that mean "do not judge for real". */
const OFF_VALUES = new Set(["off", "none", "mock", "false", "0"]);

let warned = false;

export function judge0Endpoint(env: NodeJS.ProcessEnv = process.env): JudgeEndpoint | null {
  const rapidKey = env.JUDGE0_RAPIDAPI_KEY?.trim();
  if (rapidKey) {
    const host = env.JUDGE0_RAPIDAPI_HOST?.trim() || RAPIDAPI_DEFAULT_HOST;
    return {
      base: `https://${host}`,
      headers: {
        "X-RapidAPI-Key": rapidKey,
        "X-RapidAPI-Host": host,
      },
      mode: "rapidapi",
    };
  }

  const url = env.JUDGE0_URL?.trim().replace(/\/+$/, "");
  if (url && OFF_VALUES.has(url.toLowerCase())) return null;

  if (url) {
    const token = env.JUDGE0_AUTH_TOKEN?.trim();
    return {
      base: url,
      headers: token ? { "X-Auth-Token": token } : {},
      mode: "self-hosted",
    };
  }

  // Nothing configured: the public instance, so judging works with no setup.
  if (env.SUPABASE_SERVICE_ROLE_KEY && !warned) {
    warned = true;
    console.warn(`[judge] JUDGE0_URL is not set: students' code and the hidden tests go to ${CE_PUBLIC_URL}.`);
  }
  return { base: CE_PUBLIC_URL, headers: {}, mode: "ce-public" };
}

/** The `message` field RapidAPI (and Judge0) put in an error body, when it is short enough to show. */
function bodyMessage(body: string): string | null {
  try {
    const data = JSON.parse(body) as { message?: unknown; error?: unknown };
    const text = typeof data.message === "string" ? data.message : typeof data.error === "string" ? data.error : "";
    const clean = text.trim();
    return clean && clean.length <= 200 ? clean : null;
  } catch {
    return null;
  }
}

/**
 * Turns a refusal into a sentence a student can act on. Null when the status is
 * not one we have something specific to say about, so the caller keeps its own
 * generic wording.
 *
 * The two RapidAPI cases are the ones that actually happen on a free key:
 *   403  no subscription to the API (or the key is for another API)
 *   429  the plan's quota or rate limit is used up
 *
 * On the public CE instance 429 is ordinary traffic shaping: it takes a limited
 * number of submissions per second per IP, so the sentence asks for a retry
 * instead of blaming the code.
 */
export function describeJudgeFailure(status: number, body: string, mode: JudgeMode): string | null {
  const detail = bodyMessage(body);
  const suffix = detail ? ` (${detail})` : "";

  if (mode === "rapidapi") {
    if (status === 403) {
      return `Judge0 on RapidAPI refused the request: this key is not subscribed to the judge0-ce API${suffix}. Subscribe to the free Basic plan on RapidAPI and try again.`;
    }
    if (status === 429) {
      return `Judge0 on RapidAPI has used up its quota for now${suffix}. The plan's request limit resets on its own; try again later, or upgrade the plan for the demo.`;
    }
    if (status === 401) {
      return `Judge0 on RapidAPI rejected the API key${suffix}. Check JUDGE0_RAPIDAPI_KEY.`;
    }
  } else if (mode === "ce-public") {
    if (status === 429) {
      return `The public Judge0 is busy right now${suffix}. It limits how many submissions it takes at once; wait a few seconds and press Submit again.`;
    }
    if (status === 401 || status === 403) {
      return `The public Judge0 refused the request${suffix}. If it keeps happening, point JUDGE0_URL at your own Judge0 instance.`;
    }
  } else {
    if (status === 401 || status === 403) {
      return `Judge0 rejected the auth token${suffix}. Check JUDGE0_AUTH_TOKEN.`;
    }
    if (status === 429) {
      return `Judge0 is rate limiting this server${suffix}. Wait a moment and try again.`;
    }
  }

  if (status >= 500) {
    return `Judge0 is having trouble${suffix}. Try again in a moment.`;
  }
  return null;
}
