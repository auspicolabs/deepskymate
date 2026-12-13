# DeepSkyMate Ã¢â‚¬â€ development efforts

Auto-measured project stats. Refresh with `pnpm efforts:refresh`.

<!-- efforts:measured:start -->
_Last refreshed: 2026-12-13 (auto)_

## Snapshot

| Metric | Value | Source |
|--------|-------|--------|
| Project start (first commit) | **2026-11-12** | `git log --reverse` |
| Latest commit (as of refresh) | **2026-12-13** | `cdc71c2` — Link Expo EAS project id after Dropbox rename failure. |
| Calendar span | **32 days** (2026-11-12 → 2026-12-13) | First → latest commit date |
| Days with commits | **15** | Unique `git log` dates |
| Total commits on `main` | **60** | `git rev-list --count HEAD` |
| Source files counted | **267** | `apps/` + `packages/` |
| Current source LOC | **~56,281** | Line count under `apps/` + `packages/` |
| Git churn (all history) | **+82,589 / -9,364** (net ~**+73,225**) | `git log --numstat` |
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
| 2026-12-07 | 9 |
| 2026-12-10 | 3 |
| 2026-12-12 | 4 |
| 2026-12-13 | 2 |

### Authors

| Author | Commits |
|--------|--------:|
| Cursor Agent | 31 |
| Auspico Labs | 26 |
| itsardnepu | 17 |
| evzipmarketing | 13 |

---

## Lines of code (measured 2026-12-13)

| Area | Approx. lines |
|------|-------------:|
| `apps/web` | 27,850 |
| `apps/mobile` | 16,641 |
| `packages/core` | 7,880 |
| `packages/data` | 3,910 |
| **Total** | **~56,281** |

| Extension | Approx. lines |
|-----------|-------------:|
| `.tsx` | 30,555 |
| `.ts` | 19,730 |
| `.css` | 5,429 |
| `.json` | 328 |
| `.md` | 177 |
| `.js` | 62 |

| Tests | Value |
|-------|------:|
| `packages/core/test` files | 11 |
| Test LOC (approx.) | ~2,237 |

**Heuristic effort:** ~90–180 hours (15 active days × 6–12 h).
<!-- efforts:measured:end -->

---

## Stack & scope

- **Monorepo:** `apps/web` (Next), `apps/mobile` (Expo), `packages/core`, `packages/data`
- **Shipped:** Tonight shortlist & ranking, gear/setup, altitude windows, moon/band advice, Profile/lists, sky explorer, Planner hub (multi-target, single-target, multi-rigs, mosaic, collage, asterisms), imaging plans, CSV export
