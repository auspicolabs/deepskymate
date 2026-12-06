# Supabase (hosted foundation)

Project URL (Auspico): `https://oaghukhnnwrakwcxksoh.supabase.co`

Local phase-1 still keeps gear/site/Bortle in `localStorage` / AsyncStorage. Cloud sync and Auth use this hosted project once migrations are applied and env keys are set.

## Apply migrations (required once)

Run these SQL files **in order** in the Supabase **SQL Editor**, or with `psql` / Supabase CLI against the project database:

1. [`migrations/20261121_mobile_accounts_lists.sql`](migrations/20261121_mobile_accounts_lists.sql) — profiles, gear, lists, favorites, RLS, auth trigger  
2. [`migrations/20261202_panchang_secrets.sql`](migrations/20261202_panchang_secrets.sql) — `profiles.role`, `app_secrets`  
3. [`migrations/20261206_platform_foundation.sql`](migrations/20261206_platform_foundation.sql) — billing, ads, content, audit, feature flags, profile sync columns  

Quick paste: open [`migrations/_apply_all_phase0.sql`](migrations/_apply_all_phase0.sql) (concatenated) and run once.

Optional helper (needs database password / `DATABASE_URL`):

```powershell
pnpm supabase:apply
```

## Env

| App | Vars |
|-----|------|
| Mobile | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `apps/mobile/.env` |
| Web | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY` in `apps/web/.env.local` |

Do not commit service-role keys. See `apps/web/.env.example` for billing/Sentry placeholders.

Panchang credentials live in `app_secrets` (encrypted with `APP_SECRETS_MASTER_KEY`). Only the Next.js service role reads them; rotate from `/admin/integrations`.

## Auth — Email OTP (Phase 2)

DeepSkyMate signs in with a **6-digit email code** (`signInWithOtp` + `verifyOtp`), not a magic-link click as the primary UX.

In the Supabase dashboard:

1. **Authentication → Providers → Email** — enable Email.
2. **Authentication → Email Templates → Magic Link** (or OTP template) — body must include `{{ .Token }}` so the message shows the 6-digit code. Subject can be `Your DeepSkyMate sign-in code`.
3. **URL configuration** — Site URL = production web origin (`https://web-two-amber-94.vercel.app` or your custom domain). Add the same origin under Redirect URLs.
4. Optional: lower email rate limits only after spam protection is in place.

Account deletion: `POST /api/account/delete` with `Authorization: Bearer <access_token>` (service role deletes the Auth user; FKs cascade).
