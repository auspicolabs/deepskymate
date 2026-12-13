# DeepSkyMate mobile (`@dss/mobile`)

Expo Router app for iOS and Android. Reuses `@dss/core` and `@dss/data` for offline catalogue and planning. Online sky plates, weather, and geocoding call the Next.js APIs in `apps/web`.

Beginner Play Store path: [`.cursor/plans/05b.android_play_beginner_guide.md`](../../.cursor/plans/05b.android_play_beginner_guide.md).

## Setup

From the monorepo root:

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env
```

Set:

- `EXPO_PUBLIC_API_URL` — deployed or local web origin, e.g. `http://localhost:3000` or your LAN IP for a physical device
- `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` — optional until you enable accounts
- `EXPO_PUBLIC_SENTRY_DSN` — optional crash reporting

Apply SQL in `supabase/migrations/` for Auth + lists (see `supabase/README.md`).

## Run

```bash
# terminal 1 — API host for sky/weather/place
pnpm --filter @dss/web dev

# terminal 2 — Expo
pnpm --filter @dss/mobile start
```

Then open iOS Simulator, Android emulator, or Expo Go.

## Tabs

- **Tonight** — location/date/gear setup, shortlist, target detail (facts, altitude, framing)
- **Lists** — favorites and named lists (local-first; sync when signed in)
- **Sky** — compass heading toward the selected target
- **You** — theme, magic-link auth, offline/API status

## Store builds (EAS)

Config: [`eas.json`](./eas.json) (`preview` + `production` Android App Bundles). App version is **1.0.0** (`android.versionCode` / `ios.buildNumber` = 1). Package / bundle ID: `com.darkskyscapes.deepskymate`.

### One-time Expo project link

From this folder (`apps/mobile`):

```bash
npx eas-cli login
npx eas-cli init
```

That fills `expo.extra.eas.projectId` in `app.json`. Prefer slug **deepskymate**.

### Environment variables (required for cloud builds)

Local `.env` is **not** used by EAS cloud builders. Set these on the Expo project (dashboard **Environment variables**, or `npx eas-cli secret:create`) for **preview** and **production**:

| Variable | Notes |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Production web origin (e.g. `https://….vercel.app`) |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase **anon** public key only |
| `EXPO_PUBLIC_SENTRY_DSN` | Optional |

Never put `SUPABASE_SERVICE_ROLE_KEY` or payment secrets in the mobile app or Expo public env.

### Build Android (`.aab`)

```bash
cd apps/mobile

# Internal / Play testing (preview profile → .aab)
npx eas-cli build -p android --profile preview

# Direct install APK (sideload / device install link)
npx eas-cli build -p android --profile apk

# Store / production track AAB
npx eas-cli build -p android --profile production
```

Download the finished `.aab` from the Expo build page. Do **not** spam free-plan builds.

### Submit to Google Play (optional CLI)

After a production (or suitable) AAB exists and Play Console app is created:

```bash
cd apps/mobile
npx eas-cli submit -p android --profile production --latest
```

`submit.production` defaults to the **internal** track as a draft. You can also upload the `.aab` manually in Play Console → Internal testing.

### Version bumps

Before each new store upload:

1. Bump `expo.version` in `app.json` when the user-facing version changes (e.g. `1.0.1`).
2. Always increment `android.versionCode` (and usually `ios.buildNumber`).
3. Keep `package.json` `"version"` aligned with `expo.version`.
