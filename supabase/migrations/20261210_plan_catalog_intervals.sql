-- Allow arbitrary plan keys and billing intervals (one-time / monthly / yearly).

alter table public.plan_catalog drop constraint if exists plan_catalog_plan_key_check;

alter table public.plan_catalog
  add column if not exists billing_interval text;

update public.plan_catalog
set billing_interval = 'one_time'
where billing_interval is null;

alter table public.plan_catalog
  alter column billing_interval set default 'one_time';

alter table public.plan_catalog
  alter column billing_interval set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'plan_catalog_billing_interval_check'
      and conrelid = 'public.plan_catalog'::regclass
  ) then
    alter table public.plan_catalog
      add constraint plan_catalog_billing_interval_check
      check (billing_interval in ('one_time', 'monthly', 'yearly'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'plan_catalog_plan_key_format'
      and conrelid = 'public.plan_catalog'::regclass
  ) then
    alter table public.plan_catalog
      add constraint plan_catalog_plan_key_format
      check (plan_key ~ '^[a-z][a-z0-9_]{0,31}$');
  end if;
end $$;
