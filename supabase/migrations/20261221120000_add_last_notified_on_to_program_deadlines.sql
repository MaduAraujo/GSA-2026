alter table public.program_deadlines add column if not exists last_notified_on date;

create index if not exists program_deadlines_pending_date_idx
  on public.program_deadlines (date)
  where is_completed = false;
