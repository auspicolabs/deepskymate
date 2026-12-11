# Architecture

DeepSkyMate is a pnpm + Turbo monorepo. Shared astronomy and catalogue data stay framework-free; UI and HTTP live in apps.

## Package graph

```mermaid
flowchart TD
  core["packages/core @dss/core"]
  data["packages/data @dss/data"]
  web["apps/web @dss/web Next.js"]
  mobile["apps/mobile @dss/mobile Expo"]
  supabase[(Supabase Auth DB Storage)]
  core --> data
  core --> web
  core --> mobile
  data --> web
  data --> mobile
  web --> supabase
  mobile --> supabase
  mobile -->|"HTTPS APIs"| web
```

| Package | Role |
| --- | --- |
| `@dss/core` | Optics, altitude, ranking, entitlements, billing helpers. **No DOM / React Native APIs.** |
| `@dss/data` | Catalogue JSON, gear seeds, Bortle grid, asterisms. Depends on core only. |
| `@dss/web` | Next.js App Router UI + **all** server APIs (sky, weather, place, billing, admin, panchang). |
| `@dss/mobile` | Expo Router client. Offline planning via core/data; online via web origin + Supabase. |

## Runtime split

- **Web** is the product UI for browsers and the **API edge** for mobile (`EXPO_PUBLIC_API_URL`).
- **Mobile** never embeds billing SDKs in v1; Pro checkout opens the web `/billing` page.
- **Supabase** holds auth users, profiles, lists, gear, subscriptions, payments, plan catalog, promos, ads placements, feature flags, app content, admin RBAC.

## Product layers (v1 freemium)

1. **Guest** — Tonight planning + ads (follows Free plan `adMode` from catalog).
2. **Free (signed in)** — lists, equipment, locations, catalogue; ads per plan settings.
3. **Pro** — advanced planner modules + imaging plans; ads per plan `adMode` (`minimal` / `standard` / `none`).
4. **Purchase** — one-time (or catalog interval) unlock via Razorpay (IN) / Stripe (ROW) on the web; grant writes `subscriptions` + `payments`.

Entitlement resolution: [`packages/core/src/entitlement.ts`](../packages/core/src/entitlement.ts). Plan merge (catalog + extras): [`packages/core/src/plan-catalog-merge.ts`](../packages/core/src/plan-catalog-merge.ts). Cloud gear row mapping (web/mobile sync): [`packages/core/src/cloud-gear-sync.ts`](../packages/core/src/cloud-gear-sync.ts) — platform I/O stays in each app’s `cloud-sync.ts`. Sentry wrappers stay dual (browser vs React Native SDKs).

## Key server surfaces (`apps/web/app/api`)

| Area | Routes |
| --- | --- |
| Planning data | `/api/sky`, `/api/weather`, `/api/place`, `/api/geocode`, `/api/panchang` |
| Billing | `/api/billing/catalog`, `checkout`, `validate-promo`, `portal`, `invoices`, Stripe/Razorpay webhooks |
| Account | `/api/account/delete` |
| Admin | `/api/admin/*` (users, billing, ads, flags, content, roles, subscriptions, payments, invoices) |

Admin auth: owner token cookie and/or team role permissions (`apps/web/lib/admin-auth.ts`).

## UI dual-track (intentional)

Planner screens are implemented twice (web panels vs mobile routes) with **shared maths in `@dss/core`**. Do not force a single React component library across Next and RN in v1. Prefer extracting **non-UI** helpers when logic drifts.

See [MODULE_MAP.md](MODULE_MAP.md) for file locations.
