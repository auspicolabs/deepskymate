-- Admin-editable plan catalog + festive promo codes for one-time Pro unlock.

create table if not exists public.plan_catalog (
  plan_key text primary key check (plan_key in ('free', 'pro')),
  title text not null,
  description text not null default '',
  price_inr_paise integer not null default 0 check (price_inr_paise >= 0),
  price_usd_cents integer not null default 0 check (price_usd_cents >= 0),
  features jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  percent_off integer check (percent_off is null or (percent_off >= 1 and percent_off <= 100)),
  amount_off_inr_paise integer check (amount_off_inr_paise is null or amount_off_inr_paise >= 0),
  amount_off_usd_cents integer check (amount_off_usd_cents is null or amount_off_usd_cents >= 0),
  regions text[] not null default array['IN', 'ROW']::text[],
  valid_from timestamptz,
  valid_until timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions > 0),
  redemption_count integer not null default 0 check (redemption_count >= 0),
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_codes_code_upper check (code = upper(code)),
  constraint promo_codes_discount_present check (
    percent_off is not null
    or amount_off_inr_paise is not null
    or amount_off_usd_cents is not null
  )
);

create unique index if not exists promo_codes_code_uidx on public.promo_codes (code);

create table if not exists public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_code_id uuid not null references public.promo_codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  payment_id uuid references public.payments (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (promo_code_id, user_id)
);

alter table public.plan_catalog enable row level security;
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;

drop policy if exists "plan_catalog_public_read_active" on public.plan_catalog;
create policy "plan_catalog_public_read_active" on public.plan_catalog
  for select
  using (active = true);

-- Promos / redemptions: no client access; service role only.
revoke all on table public.promo_codes from anon, authenticated;
revoke all on table public.promo_redemptions from anon, authenticated;
revoke insert, update, delete on table public.plan_catalog from anon, authenticated;
grant select on table public.plan_catalog to anon, authenticated;

insert into public.plan_catalog (plan_key, title, description, price_inr_paise, price_usd_cents, features, active)
values
  (
    'free',
    'Free',
    'Tonight planning plus signed-in lists, equipment, and locations.',
    0,
    0,
    '{"lists":true,"equipment":true,"locations":true,"catalogue":true,"advancedPlanners":false,"imagingPlans":false,"adMode":"standard"}'::jsonb,
    true
  ),
  (
    'pro',
    'Pro',
    'Lifetime unlock: all planner modules and imaging plans, with minimal ads.',
    50000,
    1000,
    '{"lists":true,"equipment":true,"locations":true,"catalogue":true,"advancedPlanners":true,"imagingPlans":true,"adMode":"minimal"}'::jsonb,
    true
  )
on conflict (plan_key) do update
  set
    title = excluded.title,
    description = excluded.description,
    price_inr_paise = excluded.price_inr_paise,
    price_usd_cents = excluded.price_usd_cents,
    features = excluded.features,
    active = excluded.active,
    updated_at = now();
