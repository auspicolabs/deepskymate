-- Admin roles + permissions catalog (Phase 5).
-- profiles.role stays a string key; expand beyond user/admin.

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role ~ '^[a-z][a-z0-9_]{0,31}$');

create table if not exists public.app_roles (
  key text primary key,
  title text not null,
  description text not null default '',
  is_system boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_permissions (
  key text primary key,
  title text not null,
  description text not null default '',
  category text not null default 'admin'
);

create table if not exists public.app_role_permissions (
  role_key text not null references public.app_roles (key) on delete cascade,
  permission_key text not null references public.app_permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

alter table public.app_roles enable row level security;
alter table public.app_permissions enable row level security;
alter table public.app_role_permissions enable row level security;

revoke all on table public.app_roles from anon, authenticated;
revoke all on table public.app_permissions from anon, authenticated;
revoke all on table public.app_role_permissions from anon, authenticated;
grant all on table public.app_roles to service_role;
grant all on table public.app_permissions to service_role;
grant all on table public.app_role_permissions to service_role;

insert into public.app_roles (key, title, description, is_system) values
  ('user', 'User', 'Standard app account. No admin access.', true),
  ('support', 'Support', 'Dashboard access to team list, subscriptions, and revenue — not ads/billing/roles.', true),
  ('admin', 'Admin', 'Full admin dashboard access for staff.', true)
on conflict (key) do update
set title = excluded.title,
    description = excluded.description,
    is_system = excluded.is_system,
    updated_at = now();

insert into public.app_permissions (key, title, description, category) values
  ('admin.dashboard', 'Dashboard', 'View admin dashboard stats', 'admin'),
  ('admin.users', 'Users', 'View and manage app end users', 'admin'),
  ('admin.team', 'Team', 'Add and manage dashboard team members', 'admin'),
  ('admin.roles', 'Roles', 'Assign dashboard section permissions to roles', 'admin'),
  ('admin.subscriptions', 'Subscriptions', 'View subscriptions', 'admin'),
  ('admin.ads', 'Ads', 'Manage ad placements', 'admin'),
  ('admin.billing', 'Billing', 'Edit plans, promos, grant Pro', 'admin'),
  ('admin.revenue', 'Revenue', 'View payment revenue', 'admin'),
  ('admin.content', 'Content', 'Edit app content notices', 'admin'),
  ('admin.flags', 'Flags', 'Toggle feature flags', 'admin'),
  ('admin.integrations', 'Integrations', 'Manage Panchang and secrets', 'admin')
on conflict (key) do update
set title = excluded.title,
    description = excluded.description,
    category = excluded.category;

-- user: no admin permissions
delete from public.app_role_permissions where role_key = 'user';

-- support: end-user ops (not staff/roles/billing)
insert into public.app_role_permissions (role_key, permission_key) values
  ('support', 'admin.dashboard'),
  ('support', 'admin.users'),
  ('support', 'admin.subscriptions'),
  ('support', 'admin.revenue')
on conflict do nothing;

-- admin: all permissions
insert into public.app_role_permissions (role_key, permission_key)
select 'admin', key from public.app_permissions
on conflict do nothing;
