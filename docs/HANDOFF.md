# Handoff

Short guide for a new engineer taking over DeepSkyMate.

## Run it

```bash
pnpm install
pnpm check                 # must stay green
pnpm --filter @dss/web dev
pnpm --filter @dss/mobile dev
```

Docs map: [ARCHITECTURE.md](ARCHITECTURE.md) → [MODULE_MAP.md](MODULE_MAP.md) → [CONTRIBUTING.md](CONTRIBUTING.md) → [RUNBOOK.md](RUNBOOK.md).

## Env that matters

| App | Vars |
| --- | --- |
| Web | `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`, billing keys, `ADMIN_DASHBOARD_TOKEN`, optional Sentry / `APP_SECRETS_MASTER_KEY` |
| Mobile | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, optional `EXPO_PUBLIC_SENTRY_DSN` |

Examples: `apps/web/.env.example`, mobile README.

## Do not break

- **Entitlements** — Free/Pro/custom plan features and `adMode` drive UI gates and ads (`@dss/core` entitlement + catalog merge).
- **Billing webhooks** — Stripe/Razorpay must remain idempotent (`webhook_events` + `grantProLifetime`).
- **Supabase RLS** — clients may only read what policies allow; admin mutations use service role on the server.
- **Package purity** — never add `window` / React Native modules to `@dss/core` or `@dss/data`.

## Known debt (intentional or deferred)

- Dual web/mobile planner UI (shared maths only).
- AdMob still placeholder until custom/EAS client + production unit IDs.
- No native IAP in v1 (web checkout only) — Apple review risk documented in store plan.
- EAS / `eas.json` / version 1.0.0 not landed yet — see store publish plan.
- Web/mobile lack first-party unit tests; packages have Vitest.
- Large `globals.css` — section index only; not fully modularized.

## Git rollback

Tag `pre-audit-main` marks the tip before the maintainability audit branch landed.
