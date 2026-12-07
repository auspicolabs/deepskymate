---
name: Phase 3 freemium billing
overview: Freemium one-time Pro unlock (default ₹500 IN / $10 ROW) with entitlement gating, admin-editable plan catalog, festive promo codes, and web Razorpay/Stripe checkout. Provider secret IDs stay env placeholders until you add them.
todos:
  - id: schema-catalog-promos
    content: "Migration: plan_catalog + promo_codes (+ redemptions); seed Free/Pro defaults; RLS"
    status: completed
  - id: entitlement
    content: Shared entitlement from subscriptions + plan_catalog features (guest/free/pro, adMode)
    status: completed
  - id: checkout-api
    content: Checkout/portal APIs read catalog; apply promo; Stripe/Razorpay one-time; graceful if env empty
    status: completed
  - id: webhooks
    content: Stripe + Razorpay webhooks → payments + lifetime pro; store promo on payment
    status: completed
  - id: web-billing-ui
    content: /billing + success + promo field; profile subscription; hard-gate advanced modules
    status: completed
  - id: mobile-billing-ui
    content: Subscription screen + sign-in/Pro gates; CTA to web /billing
    status: completed
  - id: admin-billing
    content: Admin UI/API to edit plan_catalog prices/features and CRUD promo codes
    status: completed
  - id: plan-docs
    content: Revise platform plan Phase 3 notes for one-time freemium + catalog/promos
    status: completed
isProject: false
---

# Phase 3 — Freemium one-time Pro billing

Revises platform plan Phase 3: **not** a recurring subscription. Pro is a **lifetime unlock** via one-time checkout.

**Also in scope (your ask):** change prices/features later from the **admin dashboard**, and run **festive discount coupon codes** without a redeploy.

## Locked product rules

| Tier | Access | Ads |
|---|---|---|
| **Guest** (no sign-in) | Tonight only | Standard (Phase 4 slots) |
| **Free** (signed in) | Tonight + Target lists + Equipment + Locations (+ Catalogue) | Standard |
| **Pro** (one-time paid) | All planner modules + imaging plans + future paid extras | Minimal |

**Default Pro price (seed):** ₹500 INR (India) · $10 USD (rest of world) — editable later in `plan_catalog` via admin.  
**Provider secrets:** env-only; checkout returns “billing not configured” until you fill Stripe/Razorpay keys later.

**Pro-gated modules (hard gate + upgrade CTA):** Multi-target, Single-target, Mosaic, Multi-rigs, Collage, Imaging plans.  
**Signed-in Free may use:** Profile lists / equipment / locations / catalogue + Tonight.

Reuse existing [`subscriptions`](supabase/migrations/20261206_platform_foundation.sql) as **lifetime entitlement**: `plan='pro'`, `status='active'`, `current_period_end=null`, `provider` set; store gateway order/payment id in `external_subscription_id`.

```mermaid
flowchart LR
  admin[Admin_dashboard]
  catalog[(plan_catalog)]
  promos[(promo_codes)]
  user[User]
  billing["/billing"]
  api["/api/billing/checkout"]
  rz[Razorpay_IN]
  st[Stripe_ROW]
  wh[Webhooks]
  sb[(subscriptions_payments)]
  admin --> catalog
  admin --> promos
  user --> billing
  billing --> api
  api --> catalog
  api --> promos
  api -->|discounted_INR| rz
  api -->|discounted_USD| st
  rz --> wh
  st --> wh
  wh --> sb
```

## Data model (new migration)

### `plan_catalog`

One row per sellable/display plan (seed `free`, `pro`):

- `plan_key` text PK (`free` | `pro`)
- `title`, `description`
- `price_inr_paise` int (Pro default `50000`)
- `price_usd_cents` int (Pro default `1000`)
- `features` jsonb — e.g. `{ "lists": true, "equipment": true, "locations": true, "advancedPlanners": true, "adMode": "minimal" }`
- `active` boolean
- `updated_at`

Checkout and entitlement **read this table** (service role or authenticated select of active rows). Code defaults match seed only as fallback if DB unreachable.

### `promo_codes`

Admin-managed festive/campaign codes:

- `code` text unique (stored uppercase)
- `percent_off` int null (1–100) **or** `amount_off_inr_paise` / `amount_off_usd_cents` (one discount style per row; prefer percent for simplicity in v1, also allow fixed amount)
- `regions` text[] default `{IN,ROW}`
- `valid_from` / `valid_until` timestamptz
- `max_redemptions` int null (unlimited if null)
- `redemption_count` int default 0
- `active` boolean
- `notes` text

### `promo_redemptions`

- `promo_code_id`, `user_id`, `payment_id` null until paid, `created_at`
- Unique `(promo_code_id, user_id)` so one code per user

**RLS:** authenticated can `select` active `plan_catalog`; no client writes. Promo validation only via server API (service role). Admin writes via service-role admin APIs.

## Implementation

### 1. Entitlement helpers

- Resolve tier: guest → guest; signed-in without active pro → free; `subscriptions` pro+active → pro
- Merge feature flags from `plan_catalog.features` for that tier
- `useEntitlement` on web + mobile (Supabase read subscription + cached catalog)

### 2. Env + deps (IDs later)

Extend [`apps/web/.env.example`](apps/web/.env.example): existing Stripe/Razorpay keys; `STRIPE_PRICE_ID` optional.  
**Amounts always come from `plan_catalog`** (after promo). Stripe Checkout `mode: 'payment'` with `price_data` / line items from catalog amount so admin price changes do not require a new Stripe Price ID.  
Install `stripe`, `razorpay` in `apps/web`.

### 3. Checkout + portal API

- `POST /api/billing/checkout` — auth required; body `{ region: 'IN' | 'ROW', promoCode?: string }`
  1. Load active `pro` from `plan_catalog`
  2. If `promoCode`, validate (active, dates, region, max redemptions, not already used by user) → compute discounted amount (floor at 0; reject if would be 0 unless 100% intentional)
  3. IN → Razorpay Order at discounted paise; ROW → Stripe Checkout Session at discounted cents
  4. Stash `promo_code` + `user_id` + `plan_key` in order/session metadata
  5. Missing secrets → `503`
- `POST /api/billing/validate-promo` — auth; returns discount preview for UI
- `POST /api/billing/portal` — Stripe Customer Portal if customer id exists; else lifetime-unlock copy / support contact

### 4. Webhooks

- Stripe `checkout.session.completed` / Razorpay `payment.captured`: idempotent via `webhook_events`
- Upsert `payments` (amount = charged; `raw` includes promo) + `subscriptions` pro/active
- Increment `promo_codes.redemption_count` and attach `promo_redemptions.payment_id`

### 5. Web UI

- `/billing` — Free vs Pro from catalog; show current INR/USD; region toggle; **coupon code field** + Apply; Pay CTA
- `/billing/success` — confirm Pro
- [`profile-hub.tsx`](apps/web/components/profile-hub.tsx) subscription: live badge + Upgrade → `/billing`
- Guest/sign-in/Pro hard gates as above

### 6. Mobile UI

- [`subscription.tsx`](apps/mobile/app/profile/subscription.tsx): entitlement + prices from catalog; CTA opens web `/billing` (coupons entered on web only)
- Sign-in / Pro gates on hub + advanced planners

### 7. Admin dashboard (plans + coupons)

Under [`apps/web` admin](apps/web) (reuse existing admin auth pattern in [`admin-auth.ts`](apps/web/lib/admin-auth.ts)):

- **Plans:** edit Pro INR/USD amounts, titles, feature JSON / toggles, active flag — changes apply to next checkout immediately
- **Promos:** create/disable codes, percent or fixed off, region, validity window, max redemptions; view redemption count
- Manual **grant/revoke Pro** on a user (support) via `subscriptions` upsert `provider='manual'`

### 8. Docs

- Update [`04.pre-store_platform_infra_51316c56.plan.md`](.cursor/plans/04.pre-store_platform_infra_51316c56.plan.md) Phase 3: one-time freemium, `plan_catalog`, promo codes, admin billing
- Phase 6 legal: “lifetime unlock” + promotional pricing language

## Out of scope

- AdMob UI (Phase 4) — entitlement only exposes `adMode`
- Live Stripe/Razorpay dashboard product IDs (optional; amounts driven by our catalog)
- Native IAP / RevenueCat
- Profile/gear cloud sync (`sync` todo)
- Syncing promo rows into Stripe Coupons UI (DSM validates and discounts the charge itself)

## Verify

1. Seed shows ₹500 / $10 on `/billing`
2. Admin changes Pro to ₹400 → new checkout charges 40000 paise
3. Promo `FESTIVE20` 20% off → discounted Checkout/Order; webhook grants Pro; second use by same user rejected
4. Env empty → clear 503; with test keys → full unlock path
5. Mobile CTA opens web billing; Pro unlocks gated modules
