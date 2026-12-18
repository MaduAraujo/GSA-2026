alter table public.sessions
  drop constraint if exists sessions_type_check;

alter table public.sessions
  add constraint sessions_type_check check (type in ('Conversa', 'Masterclass', 'Sessão', 'Encontro'));
