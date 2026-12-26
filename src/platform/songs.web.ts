import { toSong, type Song } from '../lib/songs';
import { pickFiles } from './files.web';

/** PC version only: choose music files or a folder yourself, because a browser can't look through your music. */
export const songSource = 'files' as 'phone' | 'files';

export async function loadSongs(ask: boolean, folder = false): Promise<Song[] | null> {
  if (!ask) return null;
  const files = (await pickFiles('audio/*', true, folder)).filter((f) => f.type.startsWith('audio/'));
  return files.length
    ? files.map((f) => toSong(URL.createObjectURL(f), f.name, null, f.webkitRelativePath.split('/').slice(0, -1).join('/')))
    : null;
}
