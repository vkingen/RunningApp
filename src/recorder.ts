import { Location, LocationProfile, type Position, type PositionWatchHandle } from 'expo-location/next';
import { useSyncExternalStore } from 'react';
import { config } from './config';
import * as db from './db';
import { RunTracker } from './lib/tracker';
import type { GpsPoint, RunEventType } from './lib/types';
import { speakKilometre } from './voice';

/**
 * The recorder lives outside the screens, so it keeps working when the screen is locked.
 * Every point is saved the moment it arrives; a crash loses at most the last second.
 */
export type RecorderState = {
  status: 'idle' | 'recording' | 'paused';
  tracker: RunTracker | null;
  lastPoint: GpsPoint | null;
  /** When the last point reached the app, by the phone's own clock. */
  lastPointAt: number;
  /** Something the runner should know, for example that the run was recovered. */
  notice: string | null;
  version: number;
};

let state: RecorderState = {
  status: 'idle',
  tracker: null,
  lastPoint: null,
  lastPointAt: 0,
  notice: null,
  version: 0,
};
let runId: number | null = null;
let watcher: PositionWatchHandle | null = null;
let announcedKm = 0;
let busy = false;
let initialised = false;
const listeners = new Set<() => void>();

function set(change: Partial<RecorderState>) {
  state = { ...state, ...change, version: state.version + 1 };
  listeners.forEach((l) => l());
}

export function getRecorder() {
  return state;
}

export function useRecorder() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getRecorder,
    getRecorder,
  );
}

function onPosition(p: Position) {
  const point: GpsPoint = {
    t: Math.round(p.timestamp),
    lat: p.coordinates.latitude,
    lon: p.coordinates.longitude,
    acc: p.horizontalAccuracy ?? null,
    alt: p.mslAltitude ?? p.altitude ?? null,
    speed: p.speed ?? null,
    heading: p.heading ?? null,
  };
  // Pauses are saved too; the tracker leaves them out of the distance.
  if (runId !== null) {
    db.addPoint(runId, point);
    state.tracker?.addPoint(point);
    const km = Math.floor((state.tracker?.distanceM ?? 0) / 1000);
    if (km > announcedKm) {
      announcedKm = km;
      speakKilometre(state.tracker!, km);
    }
  }
  set({ lastPoint: point, lastPointAt: Date.now() });
}

/** Turns GPS on. Before a run this only works while the app is open, which is what we want. */
export function startGps() {
  if (watcher) return;
  watcher = Location.watchPosition({
    profile: LocationProfile.FITNESS,
    onPosition,
    onError: (e) => {
      stopGps();
      set({ notice: `GPS stopped: ${e.message}` });
    },
  });
  watcher.withInterval(config.gpsIntervalS).restart();
}

export function stopGps() {
  watcher?.dispose();
  watcher = null;
}

/** Keeps the app running with the screen off, shown as a notification. */
async function keepAlive() {
  const start = () =>
    Location.ensureBackgroundSessionStarted({
      notificationTitle: 'Recording your run',
      notificationBody: 'Tap to open',
      notificationColor: 0x1b3fd1,
    });
  try {
    await start();
  } catch {
    // The previous run's session may still be shutting down. Give it a moment and try once more.
    await new Promise((r) => setTimeout(r, 800));
    await start();
  }
}

function record(type: RunEventType, t = Date.now()) {
  db.addEvent(runId!, { type, t });
  state.tracker!.addEvent({ type, t });
}

/** Call once when the app opens. Picks up a run that was cut off. */
export async function initRecorder() {
  if (initialised) return;
  initialised = true;
  const unfinished = db.unfinishedRun();
  if (unfinished === null) {
    await Location.stopBackgroundSession().catch(() => {});
    return;
  }

  const { id } = unfinished;
  const events = db.loadEvents(id);
  const points = db.loadPoints(id);
  if (events.length === 0) {
    db.deleteRun(id);
    return;
  }
  runId = id;
  const tracker = RunTracker.rebuild(events, points, unfinished.autoPause === 1);
  announcedKm = Math.floor(tracker.distanceM / 1000);
  const lastEvent = events[events.length - 1];
  const wasPaused = lastEvent.type === 'pause';
  const lastSeen = Math.max(lastEvent.t, points[points.length - 1]?.t ?? 0);
  const awayMin = (Date.now() - lastSeen) / 60000;
  const autoResume = !wasPaused && awayMin <= config.maxAutoResumeMin;

  set({ tracker, status: autoResume ? 'recording' : 'paused' });
  if (!wasPaused && !autoResume) record('pause', lastSeen);
  if (!wasPaused) {
    set({
      notice: autoResume
        ? 'Your phone closed the app, but the run was saved and is still recording. Check Phone setup afterwards.'
        : 'Your phone closed the app during this run. Everything up to that point is saved.',
    });
  }
  try {
    await keepAlive();
    startGps();
  } catch (e) {
    if (state.status === 'recording') record('pause');
    set({ status: 'paused', notice: `Couldn't restart GPS: ${message(e)}` });
  }
}

export async function startRun() {
  if (busy || state.status !== 'idle') return;
  busy = true;
  try {
    if (!Location.hasLocationServicesEnabled() && !(await Location.enableLocationServices())) {
      set({ notice: 'Turn on location on your phone to record a run.' });
      return;
    }
    await keepAlive();
    startGps();
    const now = Date.now();
    const autoPause = db.isOn('autoPause');
    runId = db.createRun(now, autoPause);
    announcedKm = 0;
    set({ status: 'recording', tracker: new RunTracker(autoPause), notice: null });
    record('start', now);
  } catch (e) {
    set({ notice: `Couldn't start: ${message(e)}` });
  } finally {
    busy = false;
  }
}

export function pauseRun() {
  if (state.status !== 'recording') return;
  record('pause');
  set({ status: 'paused' });
}

export async function resumeRun() {
  if (busy || state.status !== 'paused') return;
  busy = true;
  try {
    await keepAlive();
    startGps();
    record('resume');
    set({ status: 'recording', notice: null });
  } catch (e) {
    set({ notice: `Couldn't resume: ${message(e)}` });
  } finally {
    busy = false;
  }
}

/** Saves the run and returns its id. */
export function finishRun() {
  if (runId === null || !state.tracker) return null;
  const id = runId;
  record('finish');
  // Recalculate from the saved data, so the result always matches what is stored.
  db.calculateRun({ id, autoPause: state.tracker.autoPause ? 1 : 0 });
  runId = null;
  set({ status: 'idle', tracker: null, notice: null });
  Location.stopBackgroundSession().catch(() => {});
  return id;
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
