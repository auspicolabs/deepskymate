# Runbook

## Local smoke (production-minded)

1. Web: `pnpm --filter @dss/web dev` → Tonight list, framing preview, Planner gate, Profile subscription cards, `/billing`.
2. Mobile: `pnpm --filter @dss/mobile dev` with `EXPO_PUBLIC_API_URL` pointing at the web origin (LAN IP or deployed URL — not broken localhost from a device).
3. Sign in → lists/equipment sync; grant Free/Pro from Admin → Users or Billing; confirm ads placeholders follow plan **Ads** setting (`standard` / `minimal` show, `none` hide).

## Supabase migrations

See [`supabase/README.md`](../supabase/README.md). Apply with `pnpm supabase:apply` when `DATABASE_URL` is configured, or paste SQL in the Supabase SQL editor.

Notable billing migrations:

- `20261207_billing_catalog_promos.sql` — `plan_catalog`, promos
- `20261210_plan_catalog_intervals.sql` — open plan keys + `billing_interval`
- `20261210_promo_code_name.sql` — promo display name

Until intervals migration is applied, custom plans may persist via `app_content` key `plan_catalog_extras` (admin API fallback).

## Secrets & admin

| Secret | Where |
| --- | --- |
| `ADMIN_DASHBOARD_TOKEN` | Server env; owner admin login |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only |
| Stripe / Razorpay keys | Server env; webhooks under `/api/billing/*` |
| `APP_SECRETS_MASTER_KEY` | Encrypts Admin → Integrations secrets |
| Sentry DSNs | `NEXT_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_SENTRY_DSN` |

## Efforts log

`pnpm efforts:refresh` rewrites the measured block in `EFFORTS.md`. Do not invent Cursor credits or personal hours.

## Playwright layout captures

Scripts under `apps/web/scripts/` (Playwright is a web devDependency). Not part of `pnpm test` today — use for visual/layout checks, not CI gate.

## Performance hygiene notes

- Prefer core catalogue for mobile cold start; load extended catalogue only when needed (Pro / search paths).
- Tonight shortlist scoring should stay memoized on site/date/gear — avoid re-ranking on every keystroke of unrelated UI.
- Sky/weather/place API routes: keep short caches where already set; billing/admin stay `Cache-Control: no-store`.
- `@dss/data` JSON is large — import only the catalogue surface the screen needs.

## Common failures

| Symptom | Likely cause |
| --- | --- |
| Mobile “Unable to resolve @supabase/…” | Sparse `apps/mobile/node_modules`; Metro resolves workspace root via `metro.config.js` — reinstall or restart with `--clear` |
| Custom plans missing on client | Extras in `app_content` not merged; clients load API + Supabase merge |
| Plan create `plan_key_check` | Apply `20261210_plan_catalog_intervals.sql` or rely on extras fallback |
| Ads missing on Pro | Plan `adMode` is `none`, or stale entitlement cache — hard refresh |
