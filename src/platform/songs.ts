import { getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { toSong, withTags, type Song } from '../lib/songs';
import { phone } from './phone';

export const songSource = 'phone' as 'phone' | 'files';

/** All songs on the phone, or null when the app isn't allowed to see them. */
export async function loadSongs(ask: boolean, _folder = false): Promise<Song[] | null> {
  let permission = await getPermissionsAsync(false, ['audio']);
  if (!permission.granted && ask) permission = await requestPermissionsAsync(false, ['audio']);
  if (!permission.granted) return null;
  return (await phone.listSongs())
    .filter((s) => s.file)
    .map((s) => withTags(toSong(s.uri, s.file!, s.duration ? s.duration / 1000 : null, s.folder), s.title, s.artist));
}
