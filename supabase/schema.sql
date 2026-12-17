-- ============================================================
-- JudgeCraft schema
-- شغّل الملف ده كامل في Supabase → SQL Editor → New query
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- profiles: بيانات الطالب ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  full_name text,
  created_at timestamptz not null default now()
);

-- ---------- problems: المسائل ----------
create table if not exists public.problems (
  id text primary key,                      -- مثال: 4A
  name text not null,
  rating integer,
  tags text[] not null default '{}',
  statement text,
  input_format text,
  output_format text,
  time_limit numeric not null default 1,
  memory_limit integer not null default 256,
  url text,
  created_at timestamptz not null default now()
);

create index if not exists problems_rating_idx on public.problems (rating);
create index if not exists problems_tags_idx on public.problems using gin (tags);

-- ---------- problem_tests: تستات كل مسألة ----------
create table if not exists public.problem_tests (
  id bigserial primary key,
  problem_id text not null references public.problems (id) on delete cascade,
  position integer not null default 0,
  input text not null default '',
  expected_output text not null default '',
  is_sample boolean not null default false,   -- الأمثلة بس اللي الطالب يشوفها
  unique (problem_id, position)
);

-- ---------- submissions: محاولات الطلبة ----------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  problem_id text references public.problems (id) on delete set null,
  language text not null,
  source_code text not null,
  verdict text,                               -- accepted / wrong_answer / tle / ...
  status_id integer,                          -- رقم الحالة من Judge0
  stdout text,
  stderr text,
  time_ms integer,
  memory_kb integer,
  created_at timestamptz not null default now()
);

create index if not exists submissions_user_idx on public.submissions (user_id, created_at desc);
create index if not exists submissions_problem_idx on public.submissions (problem_id);

-- ---------- بروفايل تلقائي لكل مستخدم جديد ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.problems enable row level security;
alter table public.problem_tests enable row level security;
alter table public.submissions enable row level security;

-- problems: أي حد يقرا، مفيش كتابة من الفرونت
drop policy if exists "problems_read_all" on public.problems;
create policy "problems_read_all"
on public.problems for select
using (true);

-- problem_tests: الطالب يشوف الأمثلة بس.
-- التستات المخفية مفيش ليها policy، فمحدش يشوفها غير الـservice role.
drop policy if exists "tests_read_samples" on public.problem_tests;
create policy "tests_read_samples"
on public.problem_tests for select
using (is_sample = true);

-- submissions: كل واحد يشوف ويضيف محاولاته بس
drop policy if exists "submissions_select_own" on public.submissions;
create policy "submissions_select_own"
on public.submissions for select
using (auth.uid() = user_id);

drop policy if exists "submissions_insert_own" on public.submissions;
create policy "submissions_insert_own"
on public.submissions for insert
with check (auth.uid() = user_id);

-- profiles: الكل يقرا، صاحبه بس يعدّل
drop policy if exists "profiles_read_all" on public.profiles;
create policy "profiles_read_all"
on public.profiles for select
using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

-- ============================================================
-- خريطة نقاط الضعف: أكتر المواضيع اللي الطالب بيغلط فيها
-- ============================================================
create or replace view public.weak_topics
with (security_invoker = true)
as
select
  s.user_id,
  t.tag as topic,
  count(*) filter (where coalesce(s.verdict, '') <> 'accepted') as wrong_count,
  count(*) as total_count
from public.submissions s
join public.problems p on p.id = s.problem_id
cross join lateral unnest(p.tags) as t(tag)
group by 1, 2;

-- مثال استخدام من الفرونت:
-- supabase.from('weak_topics').select('*').order('wrong_count', { ascending: false })
