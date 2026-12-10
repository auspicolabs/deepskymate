# Supabase (hosted foundation)

Project URL (Auspico): `https://oaghukhnnwrakwcxksoh.supabase.co`

Local phase-1 still keeps gear/site/Bortle in `localStorage` / AsyncStorage. Cloud sync and Auth use this hosted project once migrations are applied and env keys are set.

## Apply migrations (required once)

Run these SQL files **in order** in the Supabase **SQL Editor**, or with `psql` / Supabase CLI against the project database:

1. [`migrations/20261121_mobile_accounts_lists.sql`](migrations/20261121_mobile_accounts_lists.sql) — profiles, gear, lists, favorites, RLS, auth trigger  
2. [`migrations/20261202_panchang_secrets.sql`](migrations/20261202_panchang_secrets.sql) — `profiles.role`, `app_secrets`  
3. [`migrations/20261206_platform_foundation.sql`](migrations/20261206_platform_foundation.sql) — billing, ads, content, audit, feature flags, profile sync columns
4. [`migrations/20261207_billing_catalog_promos.sql`](migrations/20261207_billing_catalog_promos.sql) — `plan_catalog`, `promo_codes`, `promo_redemptions` (one-time Pro + festive coupons)
5. [`migrations/20261210_plan_catalog_intervals.sql`](migrations/20261210_plan_catalog_intervals.sql) — open plan keys + `billing_interval` (`one_time` / `monthly` / `yearly`)
6. [`migrations/20261210_promo_code_name.sql`](migrations/20261210_promo_code_name.sql) — optional `promo_codes.name` display label  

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

DeepSkyMate auth UX:

- **Existing users:** email + password (`signInWithPassword`)
- **New users:** email + password signup, then **email OTP** (`signUp` + `verifyOtp` type `signup`)

OTP length is set under **Authentication → Providers → Email → Email OTP length** (hosted default is often **8**; app accepts 6–10). Templates should say “activation code,” not a hard-coded digit count.

If the inbox shows only **“Confirm email address”** with a link and **no digits**, the Supabase email template is still the default magic-link/confirm template. Fix the templates below.

### Dashboard steps

1. Open [Authentication → Email Templates](https://supabase.com/dashboard/project/oaghukhnnwrakwcxksoh/auth/templates).
2. Edit **both**:
   - **Magic Link**
   - **Confirm signup**
3. Subject (either): `Your DeepSkyMate sign-in code`
4. Body (replace the default link-only HTML) with something like:

```html
<h2>Your DeepSkyMate sign-in code</h2>
<p>Enter this code in the app:</p>
<p style="font-size:24px;letter-spacing:4px;"><strong>{{ .Token }}</strong></p>
<p>If you did not request this, you can ignore the email.</p>
```

`{{ .Token }}` is required — that is the code `verifyOtp` accepts.

5. **Authentication → Providers → Email** — Email enabled.
6. **Authentication → URL Configuration** — Site URL = `http://localhost:3000` while testing locally (also add `https://web-two-amber-94.vercel.app` under Redirect URLs).
7. Save → send a new code from Profile (old emails stay link-only).

**Already registered:** If you sign up again with a confirmed email, Supabase sends **no** email (anti-enumeration). The app detects empty `identities` and asks you to **Sign in** instead. For a stuck unconfirmed user, use **Resend code** on the Activate screen, or delete the user in Authentication → Users and sign up fresh.

Optional: under **Providers → Email**, you can turn off **Confirm email** for faster OTP testing; keep templates with `{{ .Token }}` either way.

Account deletion: `POST /api/account/delete` with `Authorization: Bearer <access_token>` (service role deletes the Auth user; FKs cascade).
