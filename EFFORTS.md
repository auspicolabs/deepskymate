# DeepSkyMate Ã¢â‚¬â€ development efforts

Auto-measured project stats. Refresh with `pnpm efforts:refresh`.

<!-- efforts:measured:start -->
_Last refreshed: 2026-12-12 (auto)_

## Snapshot

| Metric | Value | Source |
|--------|-------|--------|
| Project start (first commit) | **2026-11-12** | `git log --reverse` |
| Latest commit (as of refresh) | **2026-12-12** | `45544e1` — Start maintainability audit branch with Dropbox-safe pnpm import. |
| Calendar span | **31 days** (2026-11-12 → 2026-12-12) | First → latest commit date |
| Days with commits | **14** | Unique `git log` dates |
| Total commits on `main` | **55** | `git rev-list --count HEAD` |
| Source files counted | **264** | `apps/` + `packages/` |
| Current source LOC | **~55,759** | Line count under `apps/` + `packages/` |
| Git churn (all history) | **+80,907 / -8,821** (net ~**+72,086**) | `git log --numstat` |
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
| 2026-12-12 | 1 |

### Authors

| Author | Commits |
|--------|--------:|
| Cursor Agent | 31 |
| Auspico Labs | 21 |
| itsardnepu | 17 |
| evzipmarketing | 13 |

---

## Lines of code (measured 2026-12-12)

| Area | Approx. lines |
|------|-------------:|
| `apps/web` | 27,666 |
| `apps/mobile` | 16,390 |
| `packages/core` | 7,793 |
| `packages/data` | 3,910 |
| **Total** | **~55,759** |

| Extension | Approx. lines |
|-----------|-------------:|
| `.tsx` | 30,272 |
| `.ts` | 19,643 |
| `.css` | 5,394 |
| `.json` | 278 |
| `.md` | 110 |
| `.js` | 62 |

| Tests | Value |
|-------|------:|
| `packages/core/test` files | 10 |
| Test LOC (approx.) | ~2,206 |

**Heuristic effort:** ~84–168 hours (14 active days × 6–12 h).
<!-- efforts:measured:end -->

---

## Stack & scope

- **Monorepo:** `apps/web` (Next), `apps/mobile` (Expo), `packages/core`, `packages/data`
- **Shipped:** Tonight shortlist & ranking, gear/setup, altitude windows, moon/band advice, Profile/lists, sky explorer, Planner hub (multi-target, single-target, multi-rigs, mosaic, collage, asterisms), imaging plans, CSV export
