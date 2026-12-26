import { createBackup, loadEvents, loadPoints, restoreBackup, setSetting, type SavedRun } from './db';
import { defaultName, fileStamp } from './lib/format';
import { toGpx } from './lib/gpx';
import { pickText, shareText } from './platform/files';

export function shareGpx(run: SavedRun) {
  const gpx = toGpx(run.name ?? defaultName(run.startedAt), loadEvents(run.id), loadPoints(run.id));
  return shareText(`run-${fileStamp(run.startedAt)}.gpx`, gpx, 'application/gpx+xml', 'Share run');
}

export async function shareBackup() {
  const now = Date.now();
  await shareText(`RunningApp-backup-${fileStamp(now)}.json`, createBackup(), 'application/json', 'Save backup');
  setSetting('lastBackup', String(now));
}

/** Returns null if you close the file list without choosing. */
export async function pickAndRestore() {
  const text = await pickText();
  return text === null ? null : restoreBackup(text);
}
