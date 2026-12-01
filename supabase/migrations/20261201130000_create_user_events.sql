create table if not exists public.user_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  location text not null check (char_length(location) between 1 and 200),
  event_date date not null,
  start_time time not null,
  last_notified_on date,
  created_at timestamptz not null default now()
);

create index if not exists user_events_user_id_idx on public.user_events (user_id);
create index if not exists user_events_event_date_idx on public.user_events (event_date);

alter table public.user_events enable row level security;

drop policy if exists "user_events_select_own" on public.user_events;
create policy "user_events_select_own" on public.user_events
  for select to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "user_events_insert_own" on public.user_events;
create policy "user_events_insert_own" on public.user_events
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_events_update_own" on public.user_events;
create policy "user_events_update_own" on public.user_events
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_events_delete_own" on public.user_events;
create policy "user_events_delete_own" on public.user_events
  for delete to authenticated
  using ( (select auth.uid()) = user_id );
