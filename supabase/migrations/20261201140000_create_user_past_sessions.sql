create table if not exists public.user_past_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  series text check (series is null or char_length(series) between 1 and 160),
  session_date date not null,
  people jsonb not null default '[]'::jsonb check (jsonb_typeof(people) = 'array'),
  created_at timestamptz not null default now()
);

create index if not exists user_past_sessions_user_id_idx on public.user_past_sessions (user_id);

alter table public.user_past_sessions enable row level security;

drop policy if exists "user_past_sessions_select_own" on public.user_past_sessions;
create policy "user_past_sessions_select_own" on public.user_past_sessions
  for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "user_past_sessions_insert_own" on public.user_past_sessions;
create policy "user_past_sessions_insert_own" on public.user_past_sessions
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_past_sessions_update_own" on public.user_past_sessions;
create policy "user_past_sessions_update_own" on public.user_past_sessions
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_past_sessions_delete_own" on public.user_past_sessions;
create policy "user_past_sessions_delete_own" on public.user_past_sessions
  for delete to authenticated
  using ( (select auth.uid()) = user_id );
