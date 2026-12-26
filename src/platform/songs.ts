import { AssetField, getPermissionsAsync, MediaType, Query, requestPermissionsAsync } from 'expo-media-library';
import { toSong, type Song } from '../lib/songs';

export const songSource = 'phone' as 'phone' | 'files';

/** All songs on the phone, or null when the app isn't allowed to see them. */
export async function loadSongs(ask: boolean): Promise<Song[] | null> {
  let permission = await getPermissionsAsync(false, ['audio']);
  if (!permission.granted && ask) permission = await requestPermissionsAsync(false, ['audio']);
  if (!permission.granted) return null;
  const files = await new Query().eq(AssetField.MEDIA_TYPE, MediaType.AUDIO).exeForMetadata();
  // Android reports milliseconds. A typical value under 10,000 would mean seconds, should that ever change.
  const lengths = files.flatMap((f) => (f.duration ? [f.duration] : [])).sort((a, b) => a - b);
  const unit = (lengths[lengths.length >> 1] ?? 10_000) < 10_000 ? 1 : 1000;
  return files
    .filter((f) => f.filename !== null)
    .map((f) => toSong(f.id, f.filename!, f.duration === null ? null : f.duration / unit));
}
