# DeepSkyMate Ã¢â‚¬â€ development efforts

Auto-measured project stats. Refresh with `pnpm efforts:refresh`.

<!-- efforts:measured:start -->
_Last refreshed: 2026-12-07 (auto)_

## Snapshot

| Metric | Value | Source |
|--------|-------|--------|
| Project start (first commit) | **2026-11-12** | `git log --reverse` |
| Latest commit (as of refresh) | **2026-12-07** | `61b6608` — Start Phase 5 admin dashboard with ads, users, revenue, and flags. |
| Calendar span | **26 days** (2026-11-12 → 2026-12-07) | First → latest commit date |
| Days with commits | **12** | Unique `git log` dates |
| Total commits on `main` | **46** | `git rev-list --count HEAD` |
| Source files counted | **256** | `apps/` + `packages/` |
| Current source LOC | **~52,136** | Line count under `apps/` + `packages/` |
| Git churn (all history) | **+71,974 / -7,096** (net ~**+64,878**) | `git log --numstat` |
| Cursor agent transcripts (local) | **23** chats under this project | Agent transcript folder |

---

## Commit days

| Date | Commits |
|------|--------:|
| 2026-11-12 | 4 |
| 2026-11-13 | 12 |
| 2026-11-14 | 4 |
| 2026-11-21 | 2 |
| 2026-11-22 | 1 |
| 2026-11-23 | 1 |
| 2026-11-24 | 4 |
| 2026-11-26 | 4 |
| 2026-11-28 | 1 |
| 2026-12-02 | 1 |
| 2026-12-06 | 8 |
| 2026-12-07 | 4 |

### Authors

| Author | Commits |
|--------|--------:|
| Cursor Agent | 31 |
| itsardnepu | 17 |
| evzipmarketing | 13 |
| Auspico Labs | 12 |

---

## Lines of code (measured 2026-12-07)

| Area | Approx. lines |
|------|-------------:|
| `apps/web` | 25,023 |
| `apps/mobile` | 15,870 |
| `packages/core` | 7,333 |
| `packages/data` | 3,910 |
| **Total** | **~52,136** |

| Extension | Approx. lines |
|-----------|-------------:|
| `.tsx` | 28,356 |
| `.ts` | 18,389 |
| `.css` | 4,963 |
| `.json` | 274 |
| `.md` | 110 |
| `.js` | 44 |

| Tests | Value |
|-------|------:|
| `packages/core/test` files | 9 |
| Test LOC (approx.) | ~2,137 |

**Heuristic effort:** ~72–144 hours (12 active days × 6–12 h).
<!-- efforts:measured:end -->

---

## Stack & scope

- **Monorepo:** `apps/web` (Next), `apps/mobile` (Expo), `packages/core`, `packages/data`
- **Shipped:** Tonight shortlist & ranking, gear/setup, altitude windows, moon/band advice, Profile/lists, sky explorer, Planner hub (multi-target, single-target, multi-rigs, mosaic, collage, asterisms), imaging plans, CSV export
