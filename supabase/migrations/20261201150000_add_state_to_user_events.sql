alter table public.user_events
  add column if not exists state text;

alter table public.user_events
  drop constraint if exists user_events_state_check;

alter table public.user_events
  add constraint user_events_state_check check (
    state is null or state in (
      'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
      'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
    )
  );
