-- ============================================================
--  PySEC Academy — accounts + progress storage
--  Run this once in Supabase -> SQL Editor -> New query -> Run.
--  It creates one row of progress per user, and locks it down so
--  a signed-in user can ONLY ever read/write their own row.
-- ============================================================

-- 1) The table: one row per user, progress kept as JSON.
create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2) Turn ON Row Level Security. Until policies exist, this DENIES everything —
--    which is the safe default. We add exactly the access we want below.
alter table public.progress enable row level security;

-- 3) Policies: auth.uid() is the logged-in user's id. Each rule checks that the
--    row belongs to them, so nobody can see or change anyone else's progress.
drop policy if exists "read own progress"   on public.progress;
drop policy if exists "insert own progress" on public.progress;
drop policy if exists "update own progress" on public.progress;

create policy "read own progress"
  on public.progress for select
  using (auth.uid() = user_id);

create policy "insert own progress"
  on public.progress for insert
  with check (auth.uid() = user_id);

create policy "update own progress"
  on public.progress for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Note: there is intentionally NO delete policy and NO "read all" policy.
-- If you ever add one, you are widening who can see data — do it deliberately.
