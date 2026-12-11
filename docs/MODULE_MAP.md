# Module map

Where features live on web vs mobile.

## Shell / navigation

| Concern | Web | Mobile |
| --- | --- | --- |
| App shell + tabs | [`apps/web/components/planner-app.tsx`](../apps/web/components/planner-app.tsx) | [`apps/mobile/app/_layout.tsx`](../apps/mobile/app/_layout.tsx), `(tabs)/` |
| Tonight | [`apps/web/components/minimal-layouts.tsx`](../apps/web/components/minimal-layouts.tsx) + [`target-panels.tsx`](../apps/web/components/target-panels.tsx) | [`apps/mobile/app/(tabs)/index.tsx`](../apps/mobile/app/(tabs)/index.tsx) |
| Planner hub | [`apps/web/components/planner-hub.tsx`](../apps/web/components/planner-hub.tsx) | [`apps/mobile/app/(tabs)/planner.tsx`](../apps/mobile/app/(tabs)/planner.tsx) |
| Profile hub | [`apps/web/components/profile-hub.tsx`](../apps/web/components/profile-hub.tsx) | [`apps/mobile/app/(tabs)/profile.tsx`](../apps/mobile/app/(tabs)/profile.tsx) |
| Sky | framing / altitude in web panels | [`apps/mobile/app/(tabs)/sky.tsx`](../apps/mobile/app/(tabs)/sky.tsx) |

## Planner modules (dual UI)

Shared optics / mosaic / collage maths: `@dss/core`. UI:

| Module | Web panel | Mobile route |
| --- | --- | --- |
| Multi-target | `multi-target-panel.tsx` | `app/planner/multi-target.tsx` |
| Multi-rigs | `multi-rigs-panel.tsx` | `app/planner/multi-rigs.tsx` |
| Mosaic | `mosaic-panel.tsx` | `app/planner/mosaic.tsx` |
| Collage | `collage-panel.tsx` | `app/planner/collage.tsx` |
| Asterisms | `asterisms-panel.tsx` | `app/planner/asterisms.tsx` |
| Single target | `single-target-panel.tsx` | (via planner hub) |

## Auth, sync, entitlements

| Concern | Web | Mobile |
| --- | --- | --- |
| Auth context | `apps/web/components/auth-context.tsx` | `apps/mobile/src/state/auth-context.tsx` |
| Cloud sync | `apps/web/lib/cloud-sync.ts` | `apps/mobile/src/lib/cloud-sync.ts` |
| Entitlement hook | `apps/web/lib/use-entitlement.ts` | `apps/mobile/src/state/entitlement-context.tsx` |
| Local storage | `apps/web/lib/storage.ts` | `apps/mobile/src/lib/storage.ts` |
| Planner state | `apps/web/lib/use-planner.ts` | `apps/mobile/src/state/use-planner.ts` |

## Billing & ads

| Concern | Location |
| --- | --- |
| Public billing page | `apps/web/app/billing/` |
| Catalog / checkout APIs | `apps/web/app/api/billing/` |
| Billing domain helpers | `apps/web/lib/billing/` |
| Admin plans / promos UI | `apps/web/app/admin/billing/` |
| Ad placeholders (web) | `apps/web/components/ad-slot.tsx` |
| Ad placeholders (mobile) | `apps/mobile/src/components/ads/admob-banner-slot.tsx` |
| Plan feature / adMode | `@dss/core` `entitlement.ts` |

## Admin

Chrome: `apps/web/components/admin-chrome.tsx`. Pages under `apps/web/app/admin/` (users, subscriptions, ads, flags, content, roles, revenue, integrations).

## Styles

Web global CSS: [`apps/web/app/globals.css`](../apps/web/app/globals.css) — see section index comment at top of file.
