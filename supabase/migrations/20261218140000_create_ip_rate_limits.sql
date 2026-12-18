create table if not exists public.api_ip_rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  request_count integer not null default 0
);

create index if not exists api_ip_rate_limits_window_start_idx on public.api_ip_rate_limits (window_start);

alter table public.api_ip_rate_limits enable row level security;

create or replace function public.check_and_increment_ip_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_max_requests integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if random() < 0.01 then
    delete from public.api_ip_rate_limits where window_start < now() - interval '1 day';
  end if;

  insert into public.api_ip_rate_limits (key, window_start, request_count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set request_count = case
          when public.api_ip_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
            then 1
          else public.api_ip_rate_limits.request_count + 1
        end,
        window_start = case
          when public.api_ip_rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
            then now()
          else public.api_ip_rate_limits.window_start
        end
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

revoke all on function public.check_and_increment_ip_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_ip_rate_limit(text, integer, integer) to service_role;
