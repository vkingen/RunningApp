import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { createBackup, loadEvents, loadPoints, restoreBackup, setSetting, type SavedRun } from './db';
import { defaultName, fileStamp } from './lib/format';
import { toGpx } from './lib/gpx';

async function share(name: string, content: string, mimeType: string, dialogTitle: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

export function shareGpx(run: SavedRun) {
  const gpx = toGpx(run.name ?? defaultName(run.startedAt), loadEvents(run.id), loadPoints(run.id));
  return share(`run-${fileStamp(run.startedAt)}.gpx`, gpx, 'application/gpx+xml', 'Share run');
}

export async function shareBackup() {
  const now = Date.now();
  await share(`RunningApp-backup-${fileStamp(now)}.json`, createBackup(), 'application/json', 'Save backup');
  setSetting('lastBackup', String(now));
}

/** Returns null if you close the file list without choosing. */
export async function pickAndRestore() {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'application/octet-stream', 'text/plain'] });
  if (picked.canceled) return null;
  return restoreBackup(await picked.result.text());
}
