-- ============================================================================
--  Cappuccino - Supabase schema
--  Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--  Safe to re-run: every object is created only if it is missing.
--
--  Tables
--    profiles       one row per auth user (name, Codeforces handle, level)
--    submissions    every judged run, for history and the dashboard
--    problems       the imported open-r1/codeforces dataset
--    problem_tests  hidden tests, used by "Run all tests" (server only)
--
--  Security
--    Row level security is on for every table. A user can only read and write
--    their own rows; problems are public to read; problem_tests are readable
--    only by the service role (that is: only from the server).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- profiles --
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  cf_handle   text,
  cf_rating   integer,
  level       integer check (level is null or level between 800 and 3500),
  placed_at   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'Public profile of a Cappuccino user, one row per auth user.';
comment on column public.profiles.level is 'Codeforces-style rating estimate; null until the placement test is finished.';

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles: insert own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Keep updated_at honest.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- A profile row appears the moment the account is created.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, cf_handle)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    nullif(new.raw_user_meta_data ->> 'cf_handle', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- submissions --
create table if not exists public.submissions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  problem_id     text not null,
  problem_title  text not null,
  source         text not null check (source in ('codeforces', 'barista')),
  rating         integer not null,
  language       text not null check (language in ('cpp', 'python', 'java')),
  code           text not null,
  verdict        text not null check (verdict in (
                   'accepted', 'wrong_answer', 'time_limit',
                   'memory_limit', 'runtime_error', 'compilation_error')),
  passed_tests   integer not null default 0,
  total_tests    integer not null default 0,
  failed_test    integer,
  time_ms        integer not null default 0,
  memory_kb      integer not null default 0,
  compile_output text,
  diagnosis      jsonb,
  created_at     timestamptz not null default now()
);

comment on table public.submissions is 'One row per judged run. Written by /api/judge for a signed-in user.';

create index if not exists submissions_user_created_idx on public.submissions (user_id, created_at desc);
create index if not exists submissions_user_problem_idx on public.submissions (user_id, problem_id);

alter table public.submissions enable row level security;

drop policy if exists "submissions: read own"   on public.submissions;
drop policy if exists "submissions: insert own" on public.submissions;

create policy "submissions: read own" on public.submissions
  for select to authenticated
  using (auth.uid() = user_id);

create policy "submissions: insert own" on public.submissions
  for insert to authenticated
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- problems --
create table if not exists public.problems (
  id               text primary key,              -- e.g. "cf-800-a" or "1850A"
  source           text not null default 'codeforces' check (source in ('codeforces', 'barista')),
  title            text not null,
  rating           integer not null,
  tags             text[] not null default '{}',  -- TopicId values: greedy, dp, binary-search, ...
  time_limit_sec   numeric(4, 2) not null default 1,
  memory_limit_mb  integer not null default 256,
  statement        text not null,
  input_format     text not null default '',
  output_format    text not null default '',
  samples          jsonb not null default '[]'::jsonb,   -- [{ "input": "...", "output": "..." }]
  note             text,
  steps            jsonb,                                -- { "hint": "...", "idea": "...", "approach": "..." }
  origin           jsonb,                                -- { "contestId": 1850, "index": "A" }
  created_at       timestamptz not null default now()
);

comment on table public.problems is 'Imported open-r1/codeforces rows, trimmed to the fields the site needs.';
comment on column public.problems.samples is 'Statement samples: [{ "input": "...", "output": "..." }].';
comment on column public.problems.steps is 'Step-by-step idea: { "hint": "...", "idea": "...", "approach": "..." }.';

create index if not exists problems_rating_idx on public.problems (rating);
create index if not exists problems_tags_idx on public.problems using gin (tags);

alter table public.problems enable row level security;

drop policy if exists "problems: public read" on public.problems;

-- The problem list is the product: readable without signing in, never writable
-- from the browser. Loads run with the service role key.
create policy "problems: public read" on public.problems
  for select to anon, authenticated
  using (true);

-- ----------------------------------------------------------- problem_tests --
create table if not exists public.problem_tests (
  id          bigint generated always as identity primary key,
  problem_id  text not null references public.problems (id) on delete cascade,
  position    integer not null default 0,
  input       text not null,
  output      text not null,
  created_at  timestamptz not null default now()
);

comment on table public.problem_tests is 'Hidden tests for "Run all tests". Readable by the service role only.';

create index if not exists problem_tests_problem_idx on public.problem_tests (problem_id, position);

alter table public.problem_tests enable row level security;

-- No policies on purpose: with RLS on and none defined, anon and authenticated
-- see nothing. The service role bypasses RLS, so only /api/judge can read tests.

-- ------------------------------------------------------------------ grants --
grant usage on schema public to anon, authenticated;
grant select on public.problems to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.submissions to authenticated;

-- ============================================================================
--  After running this file
--
--  1. Authentication -> Providers -> Email: turn "Confirm email" off while the
--     app has no "check your inbox" screen; otherwise sign-up stops before it
--     gets a session.
--  2. Copy the project URL and the anon key into .env.local
--     (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) and the
--     service role key into SUPABASE_SERVICE_ROLE_KEY (server only).
--  3. Import the problem dataset into public.problems (and the hidden tests into
--     public.problem_tests) with the service role key. Until then the app falls
--     back to the 19 bundled problems in src/lib/data/problems.ts.
-- ============================================================================
