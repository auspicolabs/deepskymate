---
name: Code audit handoff
overview: Full maintainability pass (docs, structure, tooling, performance) on a safety branch; after green checks and feature smoke with no regressions, merge that branch into main as the new default.
todos:
  - id: safety-branch
    content: Create and push audit/maintainability-handoff from main as safety backup
    status: completed
  - id: docs-map
    content: Add docs/ARCHITECTURE, CONTRIBUTING, MODULE_MAP, RUNBOOK, PLANS_INDEX; refresh root README
    status: completed
  - id: module-headers
    content: Add concise purpose headers on key web/mobile/core/billing entrypoints
    status: completed
  - id: tooling
    content: Fix mobile ESLint; document pnpm check as handoff gate; note Playwright scripts
    status: completed
  - id: shared-extracts
    content: Extract high-ROI shared non-UI helpers (sync/entitlement/sentry) into packages
    status: completed
  - id: split-hotspots
    content: Section/split largest UI modules safely; CSS section index for globals.css
    status: completed
  - id: perf-hygiene
    content: Targeted perf passes + smoke Tonight/Planner/Profile/Subscription
    status: completed
  - id: handoff-doc
    content: Write docs/HANDOFF.md with env, debt, and do-not-break surfaces
    status: completed
  - id: merge-main
    content: After green pnpm check + feature smoke, merge audit branch into main and push
    status: in_progress
isProject: false
---

# Full code audit and handoff cleanup

## Safety first (git)

1. Ensure working tree is clean (or commit/stash unrelated WIP).
2. Create and push a work branch from current `main`, e.g. `audit/maintainability-handoff`.
3. All audit work lands on that branch only while in progress; `main` stays the pre-audit snapshot for rollback or store work.
4. **Intended end state:** if the audit succeeds (see merge gate below), merge `audit/maintainability-handoff` into `main` and push so cleaned code becomes the default line.

## Goals

Make the monorepo readable for a new tech team: clear map of the system, intentional package boundaries, less vibe-coded duplication, documented hotspots, and measurable tooling/perf hygiene — without blocking Play Store work on `main`.

## Current gaps (baseline)

- Root [README.md](README.md) is strong on astronomy/data but **stale on product phase** (still reads like early web-only).
- No `docs/` architecture/contributor entrypoint; no root `CONTRIBUTING.md` / `AGENTS.md`.
- Heavy **web ↔ mobile duplication** (`cloud-sync`, planner hooks, sentry, storage helpers, parallel planner UIs).
- Large UI files ([apps/web/components/target-panels.tsx](apps/web/components/target-panels.tsx), [apps/web/app/globals.css](apps/web/app/globals.css), mobile planner screens).
- Tooling: mobile `lint` without eslint config; web/mobile have no `test` scripts; Playwright present but not in turbo `test`.
- `.cursor/plans/` sprawl without an index/status.

## Phase A — Documentation map

Create a small `docs/` tree and wire it from the root README:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — monorepo diagram, `@dss/core` → `@dss/data` → apps, web as API edge, entitlement/billing/ads flow, Supabase tables of record.
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — pnpm/turbo commands, branch/PR expectations, “don’t put DOM in packages”, env files, how to run web+mobile.
- [docs/MODULE_MAP.md](docs/MODULE_MAP.md) — where Tonight/Planner/Profile/Admin/Billing live on web vs mobile; key API routes under [apps/web/app/api](apps/web/app/api).
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — migrations ([supabase/README.md](supabase/README.md)), `efforts:refresh`, production smoke checklist, common failures.
- Refresh root [README.md](README.md) intro to match shipped freemium/admin/billing reality; link into `docs/`.
- Add concise file/module headers on high-traffic entrypoints (e.g. [apps/web/components/planner-app.tsx](apps/web/components/planner-app.tsx), [apps/mobile/app/_layout.tsx](apps/mobile/app/_layout.tsx), [packages/core/src/entitlement.ts](packages/core/src/entitlement.ts), billing catalog helpers) — purpose + “see also”, not essay comments.
- Add [docs/PLANS_INDEX.md](docs/PLANS_INDEX.md) listing `.cursor/plans` with status; move completed/superseded plans into `.cursor/plans/archive/` (keep store publish + beginner Android guide prominent).

## Phase B — Tooling and conventions

- Fix mobile ESLint so `pnpm --filter @dss/mobile lint` works (add config aligned with Expo/TS).
- Ensure `pnpm check` (lint + typecheck + test) is the handoff gate; document it.
- Add a root or web note for Playwright capture scripts (existing under `apps/web/scripts`) — do not invent a large new e2e suite in this pass unless smoke scripts already exist.
- Optional light Cursor rule: point agents at `docs/ARCHITECTURE.md` + “prefer shared packages over copy-paste”.

## Phase C — Structural tidy (shared code)

Extract **non-UI** duplicated client logic into a small shared package (preferred: `packages/client` or extend `@dss/core` only for pure logic):

Priority extracts (highest ROI):

- Cloud sync / profile push-pull helpers (web `apps/web/lib/cloud-sync.ts` ↔ mobile equivalent)
- Entitlement loading helpers that are identical across platforms (keep React hooks in apps; pure merge/fetch helpers shared)
- Sentry init wrappers if isomorphic enough

Do **not** force React Native + Next UI into one component library in this pass. Document that planner panels are intentionally dual-UI with shared maths in `@dss/core`.

Split or section the worst megafiles with clear region headers / submodules where safe:

- [apps/web/components/target-panels.tsx](apps/web/components/target-panels.tsx)
- Billing/admin route helpers already in [apps/web/lib/billing](apps/web/lib/billing)
- Avoid a big-bang CSS rewrite of [apps/web/app/globals.css](apps/web/app/globals.css); add a CSS section index comment map instead unless a clean extract is obvious.

## Phase D — Performance hygiene

Targeted, measured passes (no speculative micro-opts):

- Catalogue / Tonight: confirm extended catalogue lazy path and shortlist scoring don’t redo work on every keystroke unnecessarily.
- Mobile Sky / Tonight: keep or tighten existing lazy/defer patterns; avoid loading heavy planner modules on cold start.
- Web API routes: ensure caching headers / short caches remain documented for sky/weather/place.
- Bundle awareness: note large `@dss/data` JSON entrypoints; document core vs extended import discipline for mobile.
- After changes: smoke Tonight + Planner + Profile + Subscription on web and Expo; run `pnpm check`.

## Phase E — Handoff checklist

Deliver a short [docs/HANDOFF.md](docs/HANDOFF.md):

- How to run locally
- Env vars that matter (point to `.env.example` files)
- Where secrets live (Admin integrations / Supabase)
- Known debt list (intentional dual UI, AdMob placeholders, EAS not landed, etc.)
- “Do not break” surfaces: entitlements, billing webhooks, RLS assumptions

## Out of scope (this branch)

- Store EAS / Play submit (stays on store publish plan; can use `main`)
- Native AdMob production wiring
- Native IAP / RevenueCat
- Rewriting the catalogue build pipeline or moving image storage
- Mass Prettier reformat of the whole repo unless needed for lint

## Phase F — Promote to main (merge gate)

Yes: successful cleanup becomes `main`.

Merge only when **all** of these pass:

1. `pnpm check` green on the audit branch.
2. Manual smoke with **no feature regressions**: Tonight, Planner (gated modules), Profile, Subscription/billing CTA, sign-in sync, ads placeholders per plan setting, admin billing plans load.
3. Diff reviewed for accidental behavior changes (entitlements, webhooks, RLS clients).

Then:

1. Merge `audit/maintainability-handoff` → `main` (fast-forward or merge commit).
2. Push `main`.
3. Keep the audit branch tag/ref briefly so the pre-merge tip remains findable if needed; optional annotated tag `pre-audit-main` on the old `main` tip at branch creation time for an explicit rollback point.

If smoke fails: fix on the audit branch or abandon merge; do not force `main` forward.

## Suggested execution order

```mermaid
flowchart LR
  branch[Safety_branch]
  docs[Docs_map]
  tools[Tooling]
  structure[Shared_extracts]
  perf[Perf_hygiene]
  handoff[Handoff_checklist]
  mergeMain[Merge_to_main]
  branch --> docs --> tools --> structure --> perf --> handoff --> mergeMain
```

## Success criteria

- New engineer can answer “where does X live?” from `docs/` in under 15 minutes.
- `pnpm check` passes on the audit branch.
- Duplicated non-UI helpers reduced in the priority list above.
- Feature smoke passes with no regressions.
- Cleaned branch is merged to `main` and pushed.
- Store publish can proceed from updated `main` afterward (or from a store branch cut from that tip).