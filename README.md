# Sanderling

A GPS running app for Android. Records runs with the screen locked, shows them on a map with splits and pace, and keeps track of totals, goals and records. It plays the music files on your phone, and turns them down when the voice speaks. It has goals and shows how your training goes. It plans loops, trips and drawings on the map, gives spoken directions, counts your steps and listens to voice commands, started from the screen, a big button over the lock screen or your headphones. Runs are stored only on the phone.

The map comes from OpenFreeMap (© OpenMapTiles, data from OpenStreetMap), so viewing it needs internet and sends the map area to them.

Loops and drawings are worked out on the phone, from the streets in OpenFreeMap's tiles. A one-way or same-way-back route sends its start and end to the free Valhalla server run by FOSSGIS, and an address search goes to Komoot's Photon, or to OpenStreetMap's Nominatim when that is down. Both are fine for personal use and testing. Voice commands use the phone's own speech service, which may send the sound to Google unless English is downloaded.

## Get it on your phone

1. Push to `main`. GitHub builds the app (see the **Actions** tab).
2. Open the repo's **Releases** page on your phone and tap the newest `.apk`.
3. Open the app and go through **Phone setup**.

New builds install over the old one and keep your runs.

## Try it on your PC

Double-click `pc/Sanderling-PC.html`. It is the same app in your browser, with a pretend GPS you control. After changing the code, make a new one (needs Node.js 22):

```
npm install
npm run pc
```

The PC version never ends up in the phone app. Files ending in `.web.ts` or `.web.tsx` are only for the PC, and the `pc` folder isn't sent to GitHub.

## Where to change things

| What | Where |
|---|---|
| How distance and pace are measured | `src/config.ts` |
| The looks in Settings: colours, fonts, shapes | `src/theme.ts` |
| The layout of each design, before and during a run | `src/designs/` (Mint, Amber, Nightfall, Plum, Dial, Lilac) |
| What buttons, sections and choices look like per design | `src/designs/surfaces.ts` |
| Everything the run screen knows and does | `src/useRun.ts` |
| Goals and training analysis | `src/screens/GoalsScreen.tsx`, `src/lib/training.ts` |
| The music player | `src/music.ts`, `src/screens/MusicScreen.tsx` |
| Playlists and folders | `src/screens/PlaylistScreen.tsx`, `src/lib/songs.ts` |
| Screens and wording | `src/screens/` |
| The drawing around the distance | `src/components/TrackOval.tsx` |
| Distance, time and auto-pause | `src/lib/tracker.ts` |
| Splits, records and totals | `src/lib/analysis.ts` |
| What the voice says | `src/voice.ts` |
| Finding routes and addresses | `src/routing.ts` |
| Loops that never repeat a street | `src/lib/loops.ts` |
| Following a drawing | `src/lib/tracer.ts` |
| Reading streets from the map | `src/streetmap.ts`, `src/lib/streets.ts` |
| Turn directions for loops and drawings | `src/lib/directions.ts` |
| Directions, leaving the route, new ways | `src/lib/navigator.ts`, `src/navigation.ts` |
| Shapes and letters to draw | `src/lib/shapes.ts` |
| Voice commands: the words | `src/lib/commands.ts` |
| Voice commands: what they do | `src/commands.ts` |
| Listening, and how long it keeps listening | `src/listening.ts` |
| Lock-screen page | `src/screens/ArmScreen.tsx` |
| The headphone button for voice | `src/handsFree.ts`, `src/lib/gestures.ts`, `src/components/HeadsetControls.tsx` |
| Notes and marked spots | `src/notes.ts`, `src/screens/NotesScreen.tsx`, `src/components/NoteCard.tsx` |
| Voice with the screen off, and what it says when it fails | `src/lib/voiceLog.ts`, `src/components/ScreenOffCheck.tsx` |
| Changing a route road by road | `src/lib/adjust.ts` |
| The picture you share of a run | `src/components/RunCard.tsx`, `src/screens/ShareScreen.tsx` |
| Songs removed from playlists, and deleting them | `src/removed.ts`, `src/screens/RemovedScreen.tsx` |
| Steps | `src/steps.ts`, `src/lib/steps.ts` |
| Steps, voice, lock screen and headphones inside Android | `modules/running-phone/` |
| Music in one ear, headphone buttons, and music that plays on while the phone listens | `patches/` (a change to expo-audio, applied by `npm install`) |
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

- Keep the map credit (`src/components/MapCredit.tsx`) and the links under The map in Settings. The map's licences ask for them.
- The free route and address servers aren't meant for a published app. Run your own or pay for one, then change the addresses in `src/config.ts`.
- The APK is signed with a shared test key. Google Play needs a private one, and switching means reinstalling the app, so make a backup first.
- The package name in `app.config.ts` can't change after the first Play Store upload.
