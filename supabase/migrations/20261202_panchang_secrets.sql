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
