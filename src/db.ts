import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import type { GpsPoint, RunEvent } from './lib/types';

export type SavedRun = {
  id: number;
  startedAt: number;
  distanceM: number;
  movingMs: number;
  pointCount: number;
  longestGapMs: number;
};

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
  connection = d;
  return d;
}

export function createRun(startedAt: number) {
  return db().runSync('INSERT INTO runs (started_at) VALUES (?)', startedAt).lastInsertRowId;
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

export function finishRun(run: Omit<SavedRun, 'startedAt'>) {
  db().runSync(
    'UPDATE runs SET finished = 1, distance_m = ?, moving_ms = ?, point_count = ?, longest_gap_ms = ? WHERE id = ?',
    run.distanceM, Math.round(run.movingMs), run.pointCount, Math.round(run.longestGapMs), run.id,
  );
}

export function deleteRun(id: number) {
  db().runSync('DELETE FROM runs WHERE id = ?', id);
}

/** A run that was started but never finished, for example because the phone closed the app. */
export function unfinishedRunId() {
  return db().getFirstSync<{ id: number }>('SELECT id FROM runs WHERE finished = 0 ORDER BY id DESC')?.id ?? null;
}

export function loadEvents(runId: number) {
  return db().getAllSync<RunEvent>('SELECT type, t FROM events WHERE run_id = ? ORDER BY id', runId);
}

export function loadPoints(runId: number) {
  return db().getAllSync<GpsPoint>(
    'SELECT t, lat, lon, acc, alt, speed, heading FROM points WHERE run_id = ? ORDER BY t', runId,
  );
}

export function listRuns() {
  return db().getAllSync<SavedRun>(
    `SELECT id, started_at AS startedAt, distance_m AS distanceM, moving_ms AS movingMs,
            point_count AS pointCount, longest_gap_ms AS longestGapMs
     FROM runs WHERE finished = 1 ORDER BY started_at DESC`,
  );
}

export function getSetting(key: string) {
  return db().getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key)?.value ?? null;
}

export function setSetting(key: string, value: string) {
  db().runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}
