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

it('says each kilometre once, unless the voice is off', async () => {
  const { phone, recorder, db } = await openApp();
  const { spoken } = await import('expo' as any);
  await recorder.startRun();
  play(phone, points);
  expect(spoken).toHaveLength(2);
  expect(spoken[0]).toMatch(/^1 kilometre\. Time, 5 minutes/);
  expect(spoken[1]).toMatch(/^2 kilometres\. Time, 11 minutes.*Last kilometre, 5 minutes/);
  recorder.finishRun();
  db.setSetting('voice', '0');
  await recorder.startRun();
  play(phone, points.map((p) => ({ ...p, t: p.t + 3600_000 })));
  expect(spoken).toHaveLength(2);
});

it('backs up and restores runs without doubling them', async () => {
  const { phone, recorder, db } = await openApp();
  db.setSetting('weeklyGoalKm', '25');
  await recorder.startRun();
  play(phone, points);
  const id = recorder.finishRun()!;
  db.describeRun(id, 'Lakes "loop"', 'Cold & windy');
  const before = db.getRun(id)!;
  expect(db.listRecords().map((r) => r.distance)).toEqual([1000]);
  const backup = db.createBackup();
  expect(db.restoreBackup(backup)).toEqual({ added: 0, skipped: 1 });

  delete (globalThis as any).disk;
  const fresh = await openApp();
  expect(fresh.db.restoreBackup(backup)).toEqual({ added: 1, skipped: 0 });
  const after = fresh.db.listRuns()[0];
  expect(after.name).toBe('Lakes "loop"');
  expect(Math.abs(after.distanceM - before.distanceM)).toBeLessThan(2);
  expect(after.movingMs).toBe(before.movingMs);
  expect(fresh.db.listRecords()).toHaveLength(1);
  expect(fresh.db.weeklyGoalKm()).toBe(25);
  expect(() => fresh.db.restoreBackup('hello')).toThrow('isn’t a Sanderling backup');
  expect(() => fresh.db.restoreBackup('{"runs":[]}')).toThrow('isn’t a Sanderling backup');
  expect(fresh.db.listRuns()).toHaveLength(1);
});

it('upgrades the database from version 0.1 and works out its records', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const old = ((globalThis as any).disk = new DatabaseSync(':memory:'));
  old.exec(`
    CREATE TABLE runs (id INTEGER PRIMARY KEY AUTOINCREMENT, started_at INTEGER NOT NULL, finished INTEGER NOT NULL DEFAULT 0,
      distance_m REAL NOT NULL DEFAULT 0, moving_ms INTEGER NOT NULL DEFAULT 0, point_count INTEGER NOT NULL DEFAULT 0,
      longest_gap_ms INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      type TEXT NOT NULL, t INTEGER NOT NULL);
    CREATE TABLE points (id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      t INTEGER NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL, acc REAL, alt REAL, speed REAL, heading REAL);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO settings VALUES ('setupDone', '1');
    INSERT INTO runs (started_at, finished, distance_m) VALUES (${T0}, 1, 2690);
    INSERT INTO events (run_id, type, t) VALUES (1, 'start', ${T0}), (1, 'finish', ${T0 + 900_000});
  `);
  const insert = old.prepare('INSERT INTO points (run_id, t, lat, lon, acc, alt, speed, heading) VALUES (1,?,?,?,?,?,?,?)');
  for (const p of points) insert.run(p.t, p.lat, p.lon, p.acc, p.alt, p.speed, p.heading);
  const { db } = await openApp();
  db.recalculateOldRuns();
  expect(db.getSetting('setupDone')).toBe('1');
  expect(db.listRecords()).toHaveLength(1);
  expect(db.getRun(1)!.movingMs).toBe(900_000);
  expect(db.replay(db.getRun(1)!).path.length).toBeGreaterThan(300);
});

it('counts steps during a run, leaves out pauses, and keeps them in a backup', async () => {
  const { recorder, db } = await openApp();
  const { steps } = await import('expo' as any);
  const walk = (seconds: number, from: number) => {
    for (let i = 1; i <= seconds; i++) {
      vi.setSystemTime(Date.now() + 1000);
      steps.listener({ total: from + i * 3 });
    }
  };
  await recorder.startRun();
  walk(60, 9000);
  recorder.pauseRun();
  walk(33, 9180);
  await recorder.resumeRun();
  walk(47, 9279);
  expect(Math.abs(recorder.getRecorder().steps! - 321)).toBeLessThan(10);
  expect(Math.abs(recorder.cadence(Date.now())! - 180)).toBeLessThan(8);
  const id = recorder.finishRun()!;
  expect(steps.listener).toBeNull();
  const counted = db.getRun(id)!.steps!;
  expect(Math.abs(counted - 321)).toBeLessThan(10);

  db.saveDays(new Map([['2026-12-01', 7000]]));
  db.saveDays(new Map([['2026-12-01', 6500]]));
  db.savePlan({ name: 'Mine', kind: 'loop', line: [], lengthM: 1, turns: [] });
  const list = db.createPlaylist('Fast');
  db.updatePlaylist({ ...db.getPlaylist(list)!, songs: [{ uri: '1', title: 'A', artist: null, duration: 200, folder: 'Music', file: 'a.mp3' }] });
  const backup = db.createBackup();
  delete (globalThis as any).disk;
  const fresh = await openApp();
  fresh.db.restoreBackup(backup);
  fresh.db.restoreBackup(backup);
  expect(fresh.db.listRuns()[0].steps).toBe(counted);
  expect(fresh.db.loadDays().get('2026-12-01')).toBe(7000);
  expect(fresh.db.listPlans()).toHaveLength(1);
  expect(fresh.db.listPlaylists().map((p) => [p.name, p.songs.length])).toEqual([['Fast', 1]]);
});

it('goes on with the directions from where you are after stopping them', async () => {
  const app = await openApp();
  const nav = await import('../src/navigation');
  const line = points.filter((_, i) => i % 20 === 0).map(({ lat, lon }) => ({ lat, lon }));
  nav.chooseRoute({ name: 'There', kind: 'run', line, lengthM: 2700, turns: [] });
  await app.recorder.startRun();
  play(app.phone, points.slice(0, 200));
  const before = nav.getNavigation().guidance!.along;
  nav.stopDirections();
  expect(nav.getNavigation()).toMatchObject({ plan: null, guidance: null });
  play(app.phone, points.slice(200, 500));
  nav.resumeDirections(app.recorder.getRecorder().lastPoint);
  expect(nav.getNavigation().stopped).toBeNull();
  expect(nav.getNavigation().guidance!.along).toBeGreaterThan(before + 500);
  play(app.phone, points.slice(500, 520));
  expect(nav.getNavigation().guidance!.state).toBe('on');
  nav.stopDirections();
  app.recorder.finishRun();
  expect(nav.getNavigation().stopped).toBeNull();
});

it('gives directions along a route, finds a new way, and goes on after the app was closed', async () => {
  const first = await openApp();
  const { spoken } = await import('expo' as any);
  const navigation = await import('../src/navigation');
  const line = points.filter((_, i) => i % 20 === 0).map(({ lat, lon }) => ({ lat, lon }));
  navigation.chooseRoute({ name: 'There', kind: 'to', line, lengthM: 2700, turns: [{ at: 300, text: 'Turn left.' }] });
  await first.recorder.startRun();
  play(first.phone, points.slice(0, 500));
  expect(spoken).toContain('Route started. 2.7 kilometres.');
  expect(spoken.filter((s: string) => s.endsWith('urn left.'))).toHaveLength(1);
  const before = navigation.getNavigation().guidance!.along;
  expect(before).toBeGreaterThan(1200);

  const second = await openApp();
  const again = await import('../src/navigation');
  expect(Math.abs(again.getNavigation().guidance!.along - before)).toBeLessThan(60);

  const { answer } = await import('./streets');
  let asked = 0;
  vi.stubGlobal('fetch', async (address: string) => {
    asked++;
    return { ok: true, status: 200, json: async () => answer(JSON.parse(new URL(address).searchParams.get('json')!)) };
  });
  play(second.phone, points.slice(505, 540).map((p) => ({ ...p, lat: p.lat + 0.002 })));
  await vi.runAllTimersAsync();
  expect(asked).toBe(1);
  expect(again.getNavigation().plan!.lengthM).not.toBe(2700);
  second.recorder.finishRun();
  expect(again.getNavigation().plan).toBeNull();
  vi.unstubAllGlobals();
});
