---
name: Play beginner guide
overview: Add a plain-English, click-by-click guide for publishing DeepSkyMate to Google Play via Expo cloud builds (Android first), and link it from the existing store publish plan so a non-coder can follow Phase 4–6 without reading rocket science.
todos:
  - id: write-05b-guide
    content: Write .cursor/plans/05b.android_play_beginner_guide.md with Parts A–F in plain English
    status: completed
  - id: link-from-05
    content: Add beginner-guide link + Phase 4 pointer in 05.store_publish_plan
    status: completed
  - id: optional-eas-impl
    content: "After guide approval: Agent can implement eas.json, 1.0.0 bump, README publish section when user asks"
    status: cancelled
isProject: false
---

# Beginner Play publish guide

## Decision (locked)

- **Format:** New beginner guide (not rewriting [05.store_publish_plan](.cursor/plans/05.store_publish_plan_a5def0e6.plan.md) into prose). Keep `05` as the short technical checklist; add a companion guide written for a non-coder.
- **Path:** [`.cursor/plans/05b.android_play_beginner_guide.md`](.cursor/plans/05b.android_play_beginner_guide.md)
- **Scope now:** Android + Google Play only (Expo cloud builds). Apple / AdMob production / real ads SDK deferred to later sections marked “later”.
- **Build method:** Expo **cloud** Build on the Free plan (no Android Studio, no Mac).

## What I will write in the guide

Numbered steps with “what you click”, “what you type”, “what success looks like”, and “if it fails, do this”. No assumed coding knowledge beyond opening a terminal when the guide says so (or pairing with Cursor Agent for those few commands).

### Part A — What you already finished
- Expo account
- Google Play Console + org verification
- Live website/API + privacy/terms

### Part B — One-time setup on your computer (Agent can do most of this)
Repo work that currently does **not** exist yet:
- Add [`apps/mobile/eas.json`](apps/mobile/eas.json) (`preview` + `production`)
- Bump version to **1.0.0** in [`apps/mobile/app.json`](apps/mobile/app.json) (today: `0.1.0`)
- Link the Expo project (`eas init` / projectId in app config)
- Document commands in [`apps/mobile/README.md`](apps/mobile/README.md)

Guide will say: “Switch to Agent mode and ask: *Set up EAS for Android Play internal testing*” — then list what to verify afterward.

### Part C — Secrets / env (owner clicks in browsers)
Plain steps to put production values into Expo (not only local `.env`):
- `EXPO_PUBLIC_API_URL` → your Vercel site (e.g. `https://web-two-amber-94.vercel.app`)
- `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` from Supabase → Project Settings → API
- Optional Sentry DSN later

Where to paste them: Expo dashboard project → Environment variables / EAS secrets (screens described in order).

### Part D — First Android cloud build
- Install Expo CLI once (`npm i -g eas-cli` or `pnpm dlx eas-cli`)
- Login: `eas login`
- From `apps/mobile`: `eas build -p android --profile preview` (internal/testing) then later `production` for store AAB
- How to watch the build on expo.dev
- How to download the `.aab`

### Part E — Upload to Play Console (internal testing)
- Create the app listing if missing (name, package `com.darkskyscapes.deepskymate`)
- Create **Internal testing** track
- Upload AAB, fill required questionnaires at a minimal “can test” level
- Add your Google account as a tester
- Install from the Play internal link on a real phone
- Smoke checklist: Tonight → sign-in → lists → open Subscription/billing in browser → privacy link

### Part F — Still later (short, not blocking Play internal)
- Apple Developer org
- AdMob real IDs + custom client (placeholders OK for first internal build — current code in [`admob-banner-slot.tsx`](apps/mobile/src/components/ads/admob-banner-slot.tsx))
- Store screenshots / public listing copy
- Public production submit

## Light update to existing plan

In [`.cursor/plans/05.store_publish_plan_a5def0e6.plan.md`](.cursor/plans/05.store_publish_plan_a5def0e6.plan.md):
- Add a top note + link: “Non-technical step-by-step → `05b.android_play_beginner_guide.md`”
- Mark Phase 4 as “in progress / follow 05b” once the guide exists (no fake “completed” until EAS files actually land)

## What this plan does *not* do in the same pass

- Does not run `eas build` or upload to Play (needs your Expo/Google login interactively)
- Does not create Apple or AdMob accounts
- Optional follow-up after you approve: Agent implements `eas.json` + version bump + README from Part B

```mermaid
flowchart TD
  guide[Write_05b_beginner_guide]
  link[Link_from_plan_05]
  eas[Later_Agent_EAS_files]
  build[You_run_EAS_cloud_Android]
  play[You_upload_Play_internal]
  guide --> link
  link --> eas
  eas --> build --> play
```
