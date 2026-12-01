alter table public.user_events
  add column if not exists end_time time;

alter table public.user_events
  drop constraint if exists user_events_end_after_start_check;

alter table public.user_events
  add constraint user_events_end_after_start_check check (end_time is null or end_time > start_time);
