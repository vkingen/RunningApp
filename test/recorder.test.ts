import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { GpsPoint } from '../src/lib/types';
import { simulate, T0 } from './simulate';

/** Loads the app's modules fresh, like opening the app again. The database survives. */
async function openApp() {
  vi.resetModules();
  const { phone } = await import('expo-location/next' as any);
  const recorder = await import('../src/recorder');
  const db = await import('../src/db');
  const init = recorder.initRecorder();
  await vi.runAllTimersAsync();
  await init;
  return { phone, recorder, db };
}

function play(phone: any, points: GpsPoint[]) {
  for (const p of points) {
    vi.setSystemTime(p.t);
    phone.listener?.({
      timestamp: p.t,
      coordinates: { latitude: p.lat, longitude: p.lon },
      horizontalAccuracy: p.acc,
      speed: p.speed,
      heading: p.heading,
    });
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0 - 1000);
  delete (globalThis as any).disk;
});
afterEach(() => vi.useRealTimers());

const { points } = simulate([{ seconds: 900, speed: 3 }], { drift: 2 });

it('records, pauses, resumes and saves a run', async () => {
  const { phone, recorder, db } = await openApp();
  await recorder.startRun();
  expect(phone.sessionOn).toBe(true);
  play(phone, points.slice(0, 300));
  recorder.pauseRun();
  play(phone, points.slice(300, 400));
  await recorder.resumeRun();
  play(phone, points.slice(400, 700));
  const id = recorder.finishRun();
  const [saved] = db.listRuns();
  expect(saved.id).toBe(id);
  expect(Math.abs(saved.distanceM - 1800)).toBeLessThan(40);
  expect(Math.abs(saved.movingMs - 600_000)).toBeLessThan(3000);
  expect(saved.longestGapMs).toBeLessThan(3000);
  expect(phone.sessionOn).toBe(false);
  db.deleteRun(saved.id);
  expect(db.listRuns()).toHaveLength(0);
  expect(db.loadPoints(saved.id)).toHaveLength(0);
});

it('carries on after the phone closes the app for a minute', async () => {
  const first = await openApp();
  await first.recorder.startRun();
  play(first.phone, points.slice(0, 300));
  vi.setSystemTime(points[360].t);
  const second = await openApp();
  expect(second.recorder.getRecorder().status).toBe('recording');
  expect(second.recorder.getRecorder().notice).toContain('closed the app');
  play(second.phone, points.slice(361, 600));
  second.recorder.finishRun();
  const [saved] = second.db.listRuns();
  expect(Math.abs(saved.distanceM - 1800)).toBeLessThan(40);
  expect(saved.longestGapMs).toBeGreaterThan(55_000);
});

it('comes back paused at the last known point after a long time away', async () => {
  const first = await openApp();
  await first.recorder.startRun();
  play(first.phone, points.slice(0, 300));
  vi.setSystemTime(T0 + 5 * 3600_000);
  const second = await openApp();
  const s = second.recorder.getRecorder();
  expect(s.status).toBe('paused');
  expect(Math.abs(s.tracker!.movingMs(Date.now()) - 300_000)).toBeLessThan(3000);
});

it('starts even if the previous session is still shutting down', async () => {
  const { phone, recorder } = await openApp();
  phone.failStarts = 1;
  const start = recorder.startRun();
  await vi.runAllTimersAsync();
  await start;
  expect(recorder.getRecorder().status).toBe('recording');
});
