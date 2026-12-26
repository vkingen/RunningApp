# RunningApp

A GPS running app for Android. Records distance, time and pace with the screen locked, and keeps everything on the phone.

## Get it on your phone

1. Push to `main`. GitHub builds the app (see the **Actions** tab).
2. Open the repo's **Releases** page on your phone and tap the newest `.apk`.
3. Open the app and go through **Phone setup**.

New builds install over the old one and keep your runs.

## Where to change things

| What | Where |
|---|---|
| How distance and pace are measured | `src/config.ts` |
| Colours and fonts | `src/theme.ts` |
| Screens and wording | `src/screens/` |
| The track around the distance | `src/components/TrackOval.tsx` |
| Distance, time and pace calculations | `src/lib/tracker.ts` |
| Recording, pausing, crash recovery | `src/recorder.ts` |
| What is saved | `src/db.ts` |
| App name, icon, permissions | `app.config.ts`, `assets/` |

## Checks

Needs Node.js 22.

```
npm install
npm test
npm run typecheck
```

`npm test` replays simulated runs with GPS errors, so you can see if a change makes distance less accurate.

## Before publishing

- The APK is signed with a shared test key. Google Play needs a private one, and switching means reinstalling the app.
- The package name in `app.config.ts` can't change after the first Play Store upload.
