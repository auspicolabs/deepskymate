# DeepSkyMate Ã¢â‚¬â€ development efforts

Auto-measured project stats. Refresh with `pnpm efforts:refresh`.

<!-- efforts:measured:start -->
_Last refreshed: 2026-12-02 (auto)_

## Snapshot

| Metric | Value | Source |
|--------|-------|--------|
| Project start (first commit) | **2026-11-12** | `git log --reverse` |
| Latest commit (as of refresh) | **2026-11-28** | `e5a0990` — Restore star-mark favicons and cache-bust web icons. |
| Calendar span | **17 days** (2026-11-12 → 2026-11-28) | First → latest commit date |
| Days with commits | **9** | Unique `git log` dates |
| Total commits on `main` | **33** | `git rev-list --count HEAD` |
| Source files counted | **194** | `apps/` + `packages/` |
| Current source LOC | **~44,408** | Line count under `apps/` + `packages/` |
| Git churn (all history) | **+62,363 / -5,556** (net ~**+56,807**) | `git log --numstat` |
| Cursor agent transcripts (local) | **0** chats under this project | Agent transcript folder |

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

### Authors

| Author | Commits |
|--------|--------:|
| Cursor Agent | 31 |
| itsardnepu | 16 |
| evzipmarketing | 13 |

---

## Lines of code (measured 2026-12-02)

| Area | Approx. lines |
|------|-------------:|
| `apps/web` | 18,642 |
| `apps/mobile` | 14,695 |
| `packages/core` | 7,161 |
| `packages/data` | 3,910 |
| **Total** | **~44,408** |

| Extension | Approx. lines |
|-----------|-------------:|
| `.tsx` | 24,014 |
| `.ts` | 15,310 |
| `.css` | 4,699 |
| `.json` | 231 |
| `.md` | 110 |
| `.js` | 44 |

| Tests | Value |
|-------|------:|
| `packages/core/test` files | 9 |
| Test LOC (approx.) | ~2,137 |

**Heuristic effort:** ~54–108 hours (9 active days × 6–12 h).
<!-- efforts:measured:end -->

---

## Stack & scope

- **Monorepo:** `apps/web` (Next), `apps/mobile` (Expo), `packages/core`, `packages/data`
- **Shipped:** Tonight shortlist & ranking, gear/setup, altitude windows, moon/band advice, Profile/lists, sky explorer, Planner hub (multi-target, single-target, multi-rigs, mosaic, collage, asterisms), imaging plans, CSV export
