/**
 * Which backend is live.
 *
 * The switchboard runs in the browser, so the server-only keys (JUDGE0_URL,
 * AI_API_KEY, CODEFORCES_API_KEY) are turned into the public booleans below by
 * next.config.ts at build time. The keys themselves never reach the client.
 *
 * With an empty .env.local every flag is false: the app uses the mocks and
 * behaves exactly as it did before the backend was added.
 */

const on = (value: string | undefined) => value === "1" || value === "true";

export const backendConfig = {
  supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()),
  // Named after the job, not the product: these names end up in the browser's files.
  judge: on(process.env.NEXT_PUBLIC_JUDGE0_ENABLED),
  ai: on(process.env.NEXT_PUBLIC_AI_ENABLED),
  codeforces: on(process.env.NEXT_PUBLIC_CODEFORCES_ENABLED),
} as const;

export type BackendConfig = typeof backendConfig;
