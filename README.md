# RunningApp

A GPS running app for Android. Records runs with the screen locked, shows them on a map with splits and pace, and keeps track of totals, goals and records. Runs are stored only on the phone.

The map comes from OpenFreeMap (© OpenMapTiles, data from OpenStreetMap), so viewing it needs internet and sends the map area to them.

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
| Distance, time and auto-pause | `src/lib/tracker.ts` |
| Splits, records and totals | `src/lib/analysis.ts` |
| What the voice says | `src/voice.ts` |
| The map | `src/components/RouteMap.tsx`, look in `src/config.ts` |
| GPX and backup files | `src/files.ts`, `src/lib/gpx.ts` |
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

If you change how distance is measured, raise `CALCULATION` in `src/db.ts` by one. The app then recalculates all saved runs.

## Before publishing

- The APK is signed with a shared test key. Google Play needs a private one, and switching means reinstalling the app, so make a backup first.
- The package name in `app.config.ts` can't change after the first Play Store upload.
