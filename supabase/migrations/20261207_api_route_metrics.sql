-- Hourly API request / rate-limit / error counters for admin health.

create table if not exists public.api_route_metrics (
  route_key text not null,
  bucket_hour timestamptz not null,
  requests bigint not null default 0,
  rate_limited bigint not null default 0,
  errors_4xx bigint not null default 0,
  errors_5xx bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (route_key, bucket_hour)
);

create index if not exists api_route_metrics_bucket_hour_idx
  on public.api_route_metrics (bucket_hour desc);

alter table public.api_route_metrics enable row level security;

revoke all on table public.api_route_metrics from anon, authenticated;
grant all on table public.api_route_metrics to service_role;

create or replace function public.bump_api_route_metrics(
  p_route_key text,
  p_requests bigint default 0,
  p_rate_limited bigint default 0,
  p_errors_4xx bigint default 0,
  p_errors_5xx bigint default 0
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  h timestamptz := date_trunc('hour', timezone('utc', now()));
begin
  if p_route_key is null or length(trim(p_route_key)) = 0 then
    return;
  end if;

  insert into public.api_route_metrics as m (
    route_key, bucket_hour, requests, rate_limited, errors_4xx, errors_5xx, updated_at
  ) values (
    trim(p_route_key), h, greatest(p_requests, 0), greatest(p_rate_limited, 0),
    greatest(p_errors_4xx, 0), greatest(p_errors_5xx, 0), now()
  )
  on conflict (route_key, bucket_hour) do update set
    requests = m.requests + excluded.requests,
    rate_limited = m.rate_limited + excluded.rate_limited,
    errors_4xx = m.errors_4xx + excluded.errors_4xx,
    errors_5xx = m.errors_5xx + excluded.errors_5xx,
    updated_at = now();
end;
$$;

revoke all on function public.bump_api_route_metrics(text, bigint, bigint, bigint, bigint) from public, anon, authenticated;
grant execute on function public.bump_api_route_metrics(text, bigint, bigint, bigint, bigint) to service_role;
