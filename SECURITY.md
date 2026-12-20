# Security

What protects the app today, and the two things that are known not to be enough
yet. Read this before changing the database, the API routes or the middleware.

## Posture

**Accounts and sessions.** Supabase Auth owns the accounts; the browser holds only
the session cookies that `@supabase/ssr` sets. `src/proxy.ts` refreshes the session
on document requests and turns an unauthenticated visitor away from the `(app)`
routes. It does not re-check a soft navigation or a prefetch (`rsc: 1`,
`next-router-prefetch`): the document that loaded the app was checked, and a page
holds no private data, because every table is behind RLS.

**Data.** Every table has row level security on. `supabase/schema.sql` takes all
privileges back from `anon` and `authenticated` and grants back the columns the app
actually uses, so a stolen public key reaches rows only through a policy. The
service role key is used in server code only (`src/lib/supabase/admin.ts`,
`src/lib/server/*`, the API routes); it is never part of a client bundle.

**Hints.** `problems.steps` holds the hint, the idea and the approach for every
problem. It is not in the column grant for `authenticated` (and the file revokes it
explicitly, so an older database is fixed too). Hints reach the page only through
`POST /api/ai` with `action: "hint"`, which requires a session, counts the level
with `open_hint()` and returns that one step. Reading the column directly is the
solution leaking; do not add it back to a `select` in `src/lib/services/supabase`.

**Judge.** Tests and limits come from the database, never from the request; only a
Barista problem carries its own samples, with hard caps. Submissions are written by
the server with the service role, so `verified` means what it says. The browser
never sees a Judge0 key.

**Browser.** `next.config.ts` sets a Content-Security-Policy plus
`X-Frame-Options`, `nosniff`, a referrer policy, `Cross-Origin-Opener-Policy`,
`Permissions-Policy` and HSTS in production. No secret is exposed through
`NEXT_PUBLIC_*`: those are booleans derived at build time.

**Abuse.** The API routes check `sec-fetch-site`, rate-limit per account and per
address (`src/lib/server/limits.ts`, `src/lib/server/auth-attempts.ts`), and the AI
routes charge a per-day token budget (`src/lib/server/ai/budget.ts`). Sign-up and
sign-in carry a Cloudflare Turnstile challenge when it is configured.

## Known limits

**1. Rate limiting lives in the memory of one process.** `src/lib/server/limits.ts`
keeps its counters in a `Map`, so they reset on every deploy, are not shared between
instances, and are invisible to a second region. On one server it is enough to stop
a script; on several it divides the real limit by the number of instances. The
database has its own caps (triggers on `submissions`, `login_events`,
`problem_locks`, and `ai_reserve`), which is what keeps the damage bounded today.
Moving the counters to Redis or Postgres is the fix, and the module is written so
that only its internals change.

**2. CSRF protection is cookie-based, not a token.** The session is a cookie, so a
cross-site form post would carry it. Three things stand in the way: the cookies are
`SameSite=Lax`, every mutating route refuses a request whose `sec-fetch-site` is not
`same-origin` (`requireUser` in `src/lib/server/guard.ts`), and every route reads a
JSON body, which a cross-origin form cannot send. `sec-fetch-site` is sent by the
browser and is absent from older clients, so a request without it is allowed. A
per-session CSRF token (double-submit cookie or the Origin check plus a token) would
close that gap; until then, keep every state-changing route on `POST` with a JSON
body and `requireUser`.

## Reporting

Security issues: report them privately through the repository (a private
vulnerability report or a direct message to a maintainer) rather than in a public
issue.
