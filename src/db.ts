import { openDatabaseSync, type SQLiteDatabase } from './platform/sqlite';
import { config } from './config';
import { fastest } from './lib/analysis';
import { RunTracker } from './lib/tracker';
import type { Plan } from './lib/plan';
import type { RaceGoal } from './lib/training';
import { countSteps, wasRecording, type StepSample } from './lib/steps';
import type { Song } from './lib/songs';
import type { GpsPoint, RunEvent } from './lib/types';

export type SavedRun = {
  id: number;
  startedAt: number;
  distanceM: number;
  movingMs: number;
  pointCount: number;
  longestGapMs: number;
  autoPause: number;
  name: string | null;
  notes: string | null;
  /** Null when the phone didn't count */
  steps: number | null;
};

export type Best = { distance: number; ms: number; runId: number; startedAt: number };

/** Go up by one when the calculations change, and every saved run is recalculated at the next start. */
const CALCULATION = 1;

let connection: SQLiteDatabase | null = null;

function db() {
  if (connection) return connection;
  const d = openDatabaseSync('runs.db');
  d.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at INTEGER NOT NULL,
      finished INTEGER NOT NULL DEFAULT 0,
      distance_m REAL NOT NULL DEFAULT 0,
      moving_ms INTEGER NOT NULL DEFAULT 0,
      point_count INTEGER NOT NULL DEFAULT 0,
      longest_gap_ms INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      t INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      t INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      acc REAL, alt REAL, speed REAL, heading REAL
    );
    CREATE INDEX IF NOT EXISTS events_run ON events(run_id);
    CREATE INDEX IF NOT EXISTS points_run ON points(run_id, t);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  // Version 0.1 had only the tables above. Later additions go here, one step per version.
  const version = d.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version < 2) {
    d.withTransactionSync(() => {
      d.execSync(`
        ALTER TABLE runs ADD COLUMN name TEXT;
        ALTER TABLE runs ADD COLUMN notes TEXT;
        ALTER TABLE runs ADD COLUMN auto_pause INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE runs ADD COLUMN calculation INTEGER NOT NULL DEFAULT 0;
        CREATE TABLE bests (
          run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
          distance REAL NOT NULL,
          ms INTEGER NOT NULL,
          PRIMARY KEY (run_id, distance)
        );
        PRAGMA user_version = 2;
      `);
    });
  }
  if (version < 3) {
    d.withTransactionSync(() => {
      d.execSync(`
        ALTER TABLE runs ADD COLUMN steps INTEGER;
        CREATE TABLE step_samples (
          run_id INTEGER NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
          t INTEGER NOT NULL,
          total INTEGER NOT NULL
        );
        CREATE INDEX step_samples_run ON step_samples(run_id, t);
        CREATE TABLE days (day TEXT PRIMARY KEY, steps INTEGER NOT NULL);
        CREATE TABLE plans (id INTEGER PRIMARY KEY AUTOINCREMENT, saved_at INTEGER NOT NULL, plan TEXT NOT NULL);
        PRAGMA user_version = 3;
      `);
    });
  }
  if (version < 4) {
    d.withTransactionSync(() => {
      d.execSync(`
        CREATE TABLE playlists (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, songs TEXT NOT NULL);
        PRAGMA user_version = 4;
      `);
    });
  }
  if (version < 5) {
    d.withTransactionSync(() => {
      d.execSync(`
        CREATE TABLE notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          t INTEGER NOT NULL,
          kind TEXT NOT NULL,
          text TEXT NOT NULL,
          audio TEXT NOT NULL DEFAULT '[]',
          lat REAL, lon REAL, distance_m REAL,
          run_id INTEGER REFERENCES runs(id) ON DELETE SET NULL
        );
        PRAGMA user_version = 5;
      `);
    });
  }
  connection = d;
  return d;
}

// Recording

export function createRun(startedAt: number, autoPause: boolean) {
  return db().runSync('INSERT INTO runs (started_at, auto_pause) VALUES (?, ?)', startedAt, autoPause ? 1 : 0)
    .lastInsertRowId;
}

export function addEvent(runId: number, e: RunEvent) {
  db().runSync('INSERT INTO events (run_id, type, t) VALUES (?, ?, ?)', runId, e.type, e.t);
}

export function addPoint(runId: number, p: GpsPoint) {
  db().runSync(
    'INSERT INTO points (run_id, t, lat, lon, acc, alt, speed, heading) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    runId, p.t, p.lat, p.lon, p.acc, p.alt, p.speed, p.heading,
  );
}

export function addStepSample(runId: number, [t, total]: StepSample) {
  db().runSync('INSERT INTO step_samples (run_id, t, total) VALUES (?, ?, ?)', runId, t, total);
}

export function loadStepSamples(runId: number): StepSample[] {
  return db()
    .getAllSync<{ t: number; total: number }>('SELECT t, total FROM step_samples WHERE run_id = ? ORDER BY t', runId)
    .map(({ t, total }) => [t, total]);
}

/** A run that was started but never finished, for example because the phone closed the app. */
export function unfinishedRun() {
  return db().getFirstSync<{ id: number; autoPause: number }>(
    'SELECT id, auto_pause AS autoPause FROM runs WHERE finished = 0 ORDER BY id DESC',
  );
}

export function loadEvents(runId: number) {
  return db().getAllSync<RunEvent>('SELECT type, t FROM events WHERE run_id = ? ORDER BY id', runId);
}

export function loadPoints(runId: number) {
  return db().getAllSync<GpsPoint>(
    'SELECT t, lat, lon, acc, alt, speed, heading FROM points WHERE run_id = ? ORDER BY t', runId,
  );
}

/** Replays a saved run, for its map, splits and pace. */
export function replay(run: { id: number; autoPause: number }) {
  return RunTracker.rebuild(loadEvents(run.id), loadPoints(run.id), run.autoPause === 1);
}

/** Works out a finished run's numbers and records from its saved points, and stores them. */
export function calculateRun(run: { id: number; autoPause: number }) {
  const events = loadEvents(run.id);
  const tracker = replay(run);
  const end = events[events.length - 1]?.t ?? 0;
  const d = db();
  const samples = loadStepSamples(run.id);
  d.withTransactionSync(() => {
    // Without samples keep what is there: a restored backup only has the total.
    if (samples.length > 1) {
      d.runSync('UPDATE runs SET steps = ? WHERE id = ?', countSteps(samples, (t) => wasRecording(events, t)), run.id);
    }
    d.runSync(
      `UPDATE runs SET finished = 1, distance_m = ?, moving_ms = ?, point_count = ?, longest_gap_ms = ?, calculation = ?
       WHERE id = ?`,
      tracker.distanceM, Math.round(tracker.movingMs(end)), tracker.pointCount,
      Math.round(tracker.gapUntil(end)), CALCULATION, run.id,
    );
    d.runSync('DELETE FROM bests WHERE run_id = ?', run.id);
    for (const distance of config.recordDistances) {
      const ms = fastest(tracker.path, distance);
      if (ms !== null) {
        d.runSync('INSERT INTO bests (run_id, distance, ms) VALUES (?, ?, ?)', run.id, distance, Math.round(ms));
      }
    }
  });
}

/** Brings runs from earlier versions up to date. */
export function recalculateOldRuns() {
  const old = db().getAllSync<{ id: number; autoPause: number }>(
    'SELECT id, auto_pause AS autoPause FROM runs WHERE finished = 1 AND calculation < ?', CALCULATION,
  );
  old.forEach(calculateRun);
}

// Saved runs

const RUN = `SELECT id, started_at AS startedAt, distance_m AS distanceM, moving_ms AS movingMs, point_count AS pointCount,
  longest_gap_ms AS longestGapMs, auto_pause AS autoPause, name, notes, steps FROM runs WHERE finished = 1`;

export function listRuns() {
  return db().getAllSync<SavedRun>(`${RUN} ORDER BY started_at DESC`);
}

export function getRun(id: number) {
  return db().getFirstSync<SavedRun>(`${RUN} AND id = ?`, id);
}

export function describeRun(id: number, name: string, notes: string) {
  db().runSync('UPDATE runs SET name = ?, notes = ? WHERE id = ?', name.trim() || null, notes.trim() || null, id);
}

export function deleteRun(id: number) {
  db().runSync('DELETE FROM runs WHERE id = ?', id);
}

/** The fastest run for each record distance. */
export function listRecords() {
  const d = db();
  return config.recordDistances
    .map((distance) =>
      d.getFirstSync<Best>(
        `SELECT b.distance, b.ms, b.run_id AS runId, r.started_at AS startedAt FROM bests b
         JOIN runs r ON r.id = b.run_id WHERE b.distance = ? ORDER BY b.ms, r.started_at LIMIT 1`, distance,
      ),
    )
    .filter((b): b is Best => b !== null);
}

/** Every fastest stretch of every run, for estimating how fit you are. */
export function listEfforts() {
  return db().getAllSync<{ distance: number; ms: number; startedAt: number }>(
    'SELECT b.distance, b.ms, r.started_at AS startedAt FROM bests b JOIN runs r ON r.id = b.run_id',
  );
}

// Settings

export function getSetting(key: string) {
  return db().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value ?? null;
}

export function setSetting(key: string, value: string) {
  db().runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export type Switch = 'autoPause' | 'voice' | 'directions' | 'lit' | 'lockButton' | 'keepListening' | 'hideEnds';

/** On unless you turned it off, except the ones that start off. */
export function isOn(key: Switch) {
  const value = getSetting(key);
  return value === null ? key !== 'lit' : value !== '0';
}

export function weeklyGoalKm() {
  return Number(getSetting('weeklyGoalKm') ?? config.defaultWeeklyGoalKm);
}

export function weeklyGoalRuns() {
  return Number(getSetting('weeklyGoalRuns') ?? config.defaultWeeklyRuns);
}

export function raceGoal(): RaceGoal | null {
  return JSON.parse(getSetting('raceGoal') || 'null');
}

export function saveRaceGoal(goal: RaceGoal | null) {
  setSetting('raceGoal', JSON.stringify(goal));
}

export function stepGoal() {
  return Number(getSetting('stepGoal') ?? config.defaultStepGoal);
}

// Steps per day. Google forgets them after ten days, so the app keeps its own copy.

export function saveDays(days: Map<string, number>) {
  const d = db();
  d.withTransactionSync(() => {
    for (const [day, steps] of days) {
      d.runSync(
        'INSERT INTO days (day, steps) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET steps = MAX(steps, excluded.steps)',
        day, Math.round(steps),
      );
    }
  });
}

export function loadDays() {
  return new Map(db().getAllSync<{ day: string; steps: number }>('SELECT day, steps FROM days ORDER BY day').map((d) => [d.day, d.steps]));
}

// Saved routes

export type SavedPlan = { id: number; plan: Plan };

export function savePlan(plan: Plan) {
  return db().runSync('INSERT INTO plans (saved_at, plan) VALUES (?, ?)', Date.now(), JSON.stringify(plan)).lastInsertRowId;
}

export function listPlans(): SavedPlan[] {
  return db()
    .getAllSync<{ id: number; plan: string }>('SELECT id, plan FROM plans ORDER BY id DESC')
    .map(({ id, plan }) => ({ id, plan: JSON.parse(plan) }));
}

export function deletePlan(id: number) {
  db().runSync('DELETE FROM plans WHERE id = ?', id);
}

// Notes

/** Something to remember, or a place you marked. */
export type Note = {
  id: number;
  t: number;
  kind: 'note' | 'mark';
  text: string;
  /** Recordings of what you said, in order */
  audio: string[];
  lat: number | null;
  lon: number | null;
  /** How far into the run */
  distanceM: number | null;
  runId: number | null;
};

export function addNote(n: Omit<Note, 'id'>) {
  return db().runSync(
    'INSERT INTO notes (t, kind, text, audio, lat, lon, distance_m, run_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    n.t, n.kind, n.text, JSON.stringify(n.audio), n.lat, n.lon, n.distanceM, n.runId,
  ).lastInsertRowId;
}

const NOTE = 'SELECT id, t, kind, text, audio, lat, lon, distance_m AS distanceM, run_id AS runId FROM notes';
const readNote = (n: Omit<Note, 'audio'> & { audio: string }): Note => ({ ...n, audio: JSON.parse(n.audio) });

export const listNotes = () => db().getAllSync<any>(`${NOTE} ORDER BY t DESC, id DESC`).map(readNote);
export const notesOfRun = (runId: number) => db().getAllSync<any>(`${NOTE} WHERE run_id = ? ORDER BY t, id`, runId).map(readNote);

export function changeNote(id: number, text: string) {
  db().runSync('UPDATE notes SET text = ? WHERE id = ?', text, id);
}

export function deleteNote(id: number) {
  db().runSync('DELETE FROM notes WHERE id = ?', id);
}

// Playlists

export type Playlist = { id: number; name: string; songs: Song[] };

export function createPlaylist(name: string, songs: Song[] = []) {
  return db().runSync('INSERT INTO playlists (name, songs) VALUES (?, ?)', name, JSON.stringify(songs)).lastInsertRowId;
}

export function listPlaylists(): Playlist[] {
  return db()
    .getAllSync<{ id: number; name: string; songs: string }>('SELECT id, name, songs FROM playlists ORDER BY name COLLATE NOCASE')
    .map((p) => ({ ...p, songs: JSON.parse(p.songs) }));
}

export const getPlaylist = (id: number) => listPlaylists().find((p) => p.id === id) ?? null;

export function updatePlaylist({ id, name, songs }: Playlist) {
  db().runSync('UPDATE playlists SET name = ?, songs = ? WHERE id = ?', name, JSON.stringify(songs), id);
}

export function deletePlaylist(id: number) {
  db().runSync('DELETE FROM playlists WHERE id = ?', id);
}

// Backup

type RunBackup = {
  startedAt: number;
  autoPause: number;
  name: string | null;
  notes: string | null;
  steps?: number | null;
  events: [string, number][];
  /** t, lat, lon, accuracy, altitude, speed, heading */
  points: (number | null)[][];
};

/** All runs as text. Built run by run, because thousands of points add up. */
export function createBackup() {
  const runs = listRuns().map((r) => {
    const run: RunBackup = {
      startedAt: r.startedAt,
      autoPause: r.autoPause,
      name: r.name,
      notes: r.notes,
      steps: r.steps,
      events: loadEvents(r.id).map((e) => [e.type, e.t]),
      points: loadPoints(r.id).map((p) => [
        p.t, round(p.lat, 7), round(p.lon, 7), round(p.acc, 1), round(p.alt, 1), round(p.speed, 2), round(p.heading, 1),
      ]),
    };
    return JSON.stringify(run);
  });
  // The recordings are too big for a backup. The words are in it.
  const started = new Map(listRuns().map((r) => [r.id, r.startedAt]));
  const notes = listNotes().map(({ id: _, audio: __, runId, ...n }) => ({ ...n, run: runId === null ? null : (started.get(runId) ?? null) }));
  const extra = `"days":${JSON.stringify([...loadDays()])},"plans":${JSON.stringify(listPlans().map((p) => p.plan))},"playlists":${JSON.stringify(listPlaylists())},"notes":${JSON.stringify(notes)},"removedSongs":${getSetting('removedSongs') ?? '[]'}`;
  // The app's first name, so backups from before 0.9.1 and after look the same.
  return `{"app":"RunningApp","version":1,"weeklyGoalKm":${weeklyGoalKm()},"weeklyGoalRuns":${weeklyGoalRuns()},"raceGoal":${JSON.stringify(raceGoal())},${extra},"runs":[\n${runs.join(',\n')}\n]}`;
}

function round(n: number | null, digits: number) {
  return n === null ? null : Number(n.toFixed(digits));
}

/** Adds the runs from a backup. Runs you already have are left alone. */
export function restoreBackup(text: string) {
  let backup: { app?: string; version?: number; weeklyGoalKm?: number; weeklyGoalRuns?: number; raceGoal?: RaceGoal | null; runs?: RunBackup[]; days?: [string, number][]; plans?: Plan[]; playlists?: Playlist[]; removedSongs?: unknown[]; notes?: (Omit<Note, 'id' | 'audio' | 'runId'> & { run: number | null })[] };
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('This file isn’t a Sanderling backup.');
  }
  if (backup?.app !== 'RunningApp' || !Array.isArray(backup.runs)) {
    throw new Error('This file isn’t a Sanderling backup.');
  }
  if (backup.version !== 1) throw new Error('This backup was made by a newer version of the app.');

  const d = db();
  const added: { id: number; autoPause: number }[] = [];
  let skipped = 0;
  d.withTransactionSync(() => {
    for (const run of backup.runs!) {
      if (d.getFirstSync('SELECT id FROM runs WHERE started_at = ?', run.startedAt)) {
        skipped++;
        continue;
      }
      const autoPause = run.autoPause ? 1 : 0;
      const id = d.runSync(
        'INSERT INTO runs (started_at, finished, auto_pause, name, notes, steps) VALUES (?, 1, ?, ?, ?, ?)',
        run.startedAt, autoPause, run.name ?? null, run.notes ?? null, run.steps ?? null,
      ).lastInsertRowId;
      for (const [type, t] of run.events) addEvent(id, { type: type as RunEvent['type'], t });
      // Many rows per statement: a long backup would take minutes one point at a time.
      for (let i = 0; i < run.points.length; i += 100) {
        const rows = run.points.slice(i, i + 100);
        d.runSync(
          `INSERT INTO points (run_id, t, lat, lon, acc, alt, speed, heading) VALUES ${rows.map(() => '(?,?,?,?,?,?,?,?)').join(',')}`,
          rows.flatMap((row) => [id, ...row]),
        );
      }
      added.push({ id, autoPause });
    }
    if (backup.weeklyGoalKm && getSetting('weeklyGoalKm') === null) {
      setSetting('weeklyGoalKm', String(backup.weeklyGoalKm));
    }
    if (backup.removedSongs?.length && getSetting('removedSongs') === null) setSetting('removedSongs', JSON.stringify(backup.removedSongs));
    if (backup.weeklyGoalRuns && getSetting('weeklyGoalRuns') === null) setSetting('weeklyGoalRuns', String(backup.weeklyGoalRuns));
    if (backup.raceGoal && !raceGoal()) saveRaceGoal(backup.raceGoal);
  });
  added.forEach(calculateRun);
  for (const { run, ...n } of backup.notes ?? []) {
    if (d.getFirstSync('SELECT id FROM notes WHERE t = ? AND text = ?', n.t, n.text)) continue;
    const runId = run === null ? null : (d.getFirstSync<{ id: number }>('SELECT id FROM runs WHERE started_at = ?', run)?.id ?? null);
    addNote({ ...n, audio: [], runId });
  }
  if (backup.days) saveDays(new Map(backup.days));
  if (backup.playlists) {
    const names = new Set(listPlaylists().map((p) => p.name));
    backup.playlists.filter((p) => !names.has(p.name)).forEach((p) => createPlaylist(p.name, p.songs));
  }
  if (backup.plans) {
    const known = new Set(listPlans().map((p) => JSON.stringify(p.plan)));
    // The newest is first in the backup, and should be saved last.
    backup.plans.filter((p) => !known.has(JSON.stringify(p))).reverse().forEach(savePlan);
  }
  return { added: added.length, skipped };
}
