-- DeepSkyMate Phase 0: run once in Supabase SQL Editor
-- Generated concatenate of ordered migrations. Safe to re-run (IF NOT EXISTS / DROP POLICY IF EXISTS).

-- =====================================================================
-- FILE: supabase\migrations\20261121_mobile_accounts_lists.sql
-- =====================================================================
-- DeepSkyMate mobile: auth-backed profiles, gear, lists, and favorites.
-- Apply with the Supabase CLI or SQL editor. Uses anon key + RLS from the app.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.gear_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  site_name text,
  latitude double precision,
  longitude double precision,
  timezone text,
  bortle integer,
  created_at timestamptz not null default now()
);

create table if not exists public.gear_telescopes (
  id uuid primary key default gen_random_uuid(),
  gear_profile_id uuid not null references public.gear_profiles (id) on delete cascade,
  seed_id text,
  name text not null,
  aperture_mm double precision not null,
  focal_length_mm double precision not null
);

create table if not exists public.gear_cameras (
  id uuid primary key default gen_random_uuid(),
  gear_profile_id uuid not null references public.gear_profiles (id) on delete cascade,
  seed_id text,
  name text not null,
  sensor_width_mm double precision not null,
  sensor_height_mm double precision not null,
  pixel_size_um double precision not null,
  width_px integer not null,
  height_px integer not null,
  sensor text not null check (sensor in ('mono', 'colour')),
  read_noise_e double precision not null
);

create table if not exists public.gear_filters (
  id uuid primary key default gen_random_uuid(),
  gear_profile_id uuid not null references public.gear_profiles (id) on delete cascade,
  seed_id text,
  name text not null,
  kind text not null,
  bandpass_nm double precision not null,
  transmission double precision not null
);

create table if not exists public.target_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.target_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.target_lists (id) on delete cascade,
  object_id text not null,
  notes text not null default '',
  sort_order integer not null default 0,
  unique (list_id, object_id)
);

create table if not exists public.saved_targets (
  user_id uuid not null references auth.users (id) on delete cascade,
  object_id text not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, object_id)
);

alter table public.profiles enable row level security;
alter table public.gear_profiles enable row level security;
alter table public.gear_telescopes enable row level security;
alter table public.gear_cameras enable row level security;
alter table public.gear_filters enable row level security;
alter table public.target_lists enable row level security;
alter table public.target_list_items enable row level security;
alter table public.saved_targets enable row level security;

create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "gear_profiles_own" on public.gear_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "gear_telescopes_own" on public.gear_telescopes
  for all using (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  );

create policy "gear_cameras_own" on public.gear_cameras
  for all using (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  );

create policy "gear_filters_own" on public.gear_filters
  for all using (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.gear_profiles g where g.id = gear_profile_id and g.user_id = auth.uid())
  );

create policy "target_lists_own" on public.target_lists
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "target_list_items_own" on public.target_list_items
  for all using (
    exists (select 1 from public.target_lists l where l.id = list_id and l.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.target_lists l where l.id = list_id and l.user_id = auth.uid())
  );

create policy "saved_targets_own" on public.saved_targets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- FILE: supabase\migrations\20261202_panchang_secrets.sql
-- =====================================================================
-- Panchang engine secrets (server-only) and admin role on profiles.
-- Apply with the Supabase CLI or SQL editor. Clients never read app_secrets.

alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

create table if not exists public.app_secrets (
  name text primary key,
  ciphertext text not null,
  key_hint text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.app_secrets enable row level security;

-- No policies for anon/authenticated: only the service role bypasses RLS.
revoke all on table public.app_secrets from anon, authenticated;
grant all on table public.app_secrets to service_role;

-- =====================================================================
-- FILE: supabase\migrations\20261206_platform_foundation.sql
-- =====================================================================
-- DeepSkyMate platform foundation: profile sync fields, billing, ads, content, audit, flags.
-- Apply after 20261121_mobile_accounts_lists.sql and 20261202_panchang_secrets.sql.
-- Client writes: profiles (own), gear_*, lists. Service role only: subscriptions/payments/ads/content/audit/flags.

-- ---------------------------------------------------------------------------
-- Profiles — sync + soft delete
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists phone text,
  add column if not exists photo_url text,
  add column if not exists deleted_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- Subscriptions + payments
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null default 'free',
  status text not null default 'inactive'
    check (status in ('inactive', 'active', 'past_due', 'canceled', 'trialing')),
  provider text
    check (provider is null or provider in ('razorpay', 'stripe', 'manual')),
  external_customer_id text,
  external_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  provider text not null check (provider in ('razorpay', 'stripe', 'manual')),
  external_payment_id text,
  amount_cents integer not null default 0,
  currency text not null default 'INR',
  status text not null default 'pending'
    check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists payments_provider_external_uidx
  on public.payments (provider, external_payment_id)
  where external_payment_id is not null;

create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('razorpay', 'stripe')),
  event_id text not null,
  event_type text,
  processed_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb,
  unique (provider, event_id)
);

-- ---------------------------------------------------------------------------
-- Ads, content, audit, feature flags
-- ---------------------------------------------------------------------------
create table if not exists public.ad_placements (
  id uuid primary key default gen_random_uuid(),
  slot_key text not null unique,
  network text not null default 'admob',
  unit_id text,
  enabled boolean not null default false,
  platforms text[] not null default array['ios', 'android', 'web']::text[],
  fill_priority integer not null default 100,
  notes text,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_content (
  key text primary key,
  title text,
  body text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.webhook_events enable row level security;
alter table public.ad_placements enable row level security;
alter table public.app_content enable row level security;
alter table public.admin_audit_log enable row level security;
alter table public.feature_flags enable row level security;

drop policy if exists "subscriptions_own_read" on public.subscriptions;
create policy "subscriptions_own_read" on public.subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "payments_own_read" on public.payments;
create policy "payments_own_read" on public.payments
  for select using (auth.uid() = user_id);

drop policy if exists "ad_placements_public_read" on public.ad_placements;
create policy "ad_placements_public_read" on public.ad_placements
  for select using (enabled = true);

drop policy if exists "app_content_public_read" on public.app_content;
create policy "app_content_public_read" on public.app_content
  for select using (enabled = true);

drop policy if exists "feature_flags_public_read" on public.feature_flags;
create policy "feature_flags_public_read" on public.feature_flags
  for select using (true);

-- No client policies for webhook_events / admin_audit_log — service role only.
revoke all on table public.webhook_events from anon, authenticated;
grant all on table public.webhook_events to service_role;

revoke all on table public.admin_audit_log from anon, authenticated;
grant all on table public.admin_audit_log to service_role;

-- Service role retains full access (bypasses RLS). Authenticated cannot write billing/ads/content/flags.
revoke insert, update, delete on table public.subscriptions from anon, authenticated;
revoke insert, update, delete on table public.payments from anon, authenticated;
revoke insert, update, delete on table public.ad_placements from anon, authenticated;
revoke insert, update, delete on table public.app_content from anon, authenticated;
revoke insert, update, delete on table public.feature_flags from anon, authenticated;

grant select on table public.subscriptions to authenticated;
grant select on table public.payments to authenticated;
grant select on table public.ad_placements to anon, authenticated;
grant select on table public.app_content to anon, authenticated;
grant select on table public.feature_flags to anon, authenticated;

