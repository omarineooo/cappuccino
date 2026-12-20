# Cappuccino

ICPC training site built for the BATU Judge hackathon: Codeforces-style problems
judged by Judge0, a personal learning path, and an AI coach called Barista.

Live: https://cappuccino.up.railway.app

## Stack

- **Next.js 16** (App Router). This version differs from older docs: read
  [`AGENTS.md`](AGENTS.md) before changing code.
- **Supabase**: accounts, profiles, submissions, solved problems, learning paths.
  The whole database is [`supabase/schema.sql`](supabase/schema.sql). It is safe to
  run again on a live project: it creates what is missing and keeps existing rows.
- **Judge0 1.13.1**: runs student code. Without `JUDGE0_URL` the site uses the public
  `ce.judge0.com`. A self-hosted setup is in [`deploy/judge0/`](deploy/judge0).
- **Barista**: AI hints, explanations and generated problems. Providers and budgets
  are set in [`.env.example`](.env.example).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in what you need; every service is optional
npm run dev                  # http://localhost:3000
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`.

## Deploy (Railway)

The site deploys from `main` on every push. Before the first build:

1. Run `supabase/schema.sql` in the Supabase SQL editor, then follow
   [`docs/supabase-setup.md`](docs/supabase-setup.md).
2. Set the service variables from `.env.example`. `NEXT_PUBLIC_*` values are read at
   build time, so change them before a build, not after. On Railway set
   `TRUSTED_PROXY_HOPS=2` and `NEXT_PUBLIC_SITE_URL` to the public address.
3. Run a single instance: request limits live in process memory.

## More

- [`SECURITY.md`](SECURITY.md): threat model and the defences in place.
- [`PROGRESS.md`](PROGRESS.md): history of decisions and reviews (Arabic).
- [`docs/`](docs): brand, Supabase setup and other notes.
