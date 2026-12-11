# Contributing

## Prerequisites

- Node **20+**
- pnpm (pinned via root `packageManager`)
- Repo may live on Dropbox: root `.npmrc` uses `package-import-method=copy` and `nodeLinker: hoisted` to avoid hardlink issues

## Everyday commands

From repo root:

```bash
pnpm install
pnpm --filter @dss/web dev        # http://localhost:3000
pnpm --filter @dss/mobile dev     # Expo
pnpm check                        # lint + typecheck + test — required handoff / merge gate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm efforts:refresh              # updates EFFORTS.md measured block
```

Visual layout captures (not in `pnpm check`): Playwright scripts under `apps/web/scripts/capture-*.mjs` — see [RUNBOOK.md](RUNBOOK.md).

Mobile env: see [`apps/mobile/README.md`](../apps/mobile/README.md).  
Web env examples: `apps/web/.env.example` (and local `.env.local`).

## Rules of the road

1. **Keep `@dss/core` and `@dss/data` free of DOM / React Native APIs** so Expo can import them offline.
2. Prefer fixing or extracting shared logic in packages over copy-paste between web and mobile.
3. Do not commit secrets (`.env`, service role keys, billing secrets, admin tokens).
4. After meaningful commits that land on the default branch workflow, refresh `EFFORTS.md` (`pnpm efforts:refresh`) — see `.cursor/rules/refresh-efforts.mdc`.
5. Store publish / EAS work follows [`.cursor/plans/05.store_publish_plan_a5def0e6.plan.md`](../.cursor/plans/05.store_publish_plan_a5def0e6.plan.md).

## Branching

- Feature / audit work: short-lived branches off `main`.
- Keep `main` releasable; merge when `pnpm check` is green and smoke passes (Tonight, Planner gates, Profile, Subscription, ads, admin plans).

## Architecture reading order

1. [ARCHITECTURE.md](ARCHITECTURE.md)
2. [MODULE_MAP.md](MODULE_MAP.md)
3. [HANDOFF.md](HANDOFF.md)
4. [RUNBOOK.md](RUNBOOK.md)
