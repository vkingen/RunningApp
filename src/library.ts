import { useSyncExternalStore } from 'react';
import { onlySongs, type Song } from './lib/songs';
import { loadSongs } from './platform/songs';

/** The songs found on the phone. Kept between screens, so the list doesn't have to load again during a run. */
let songs: Song[] | null = null;
const listeners = new Set<() => void>();

export const getLibrary = () => songs;
export const useLibrary = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getLibrary, getLibrary);

/** Looks for music again. Returns null when the app isn't allowed to, or when nothing was chosen on the PC. */
export async function loadLibrary(ask: boolean, folder = false) {
  const found = await loadSongs(ask, folder);
  if (found) {
    songs = onlySongs(found);
    listeners.forEach((l) => l());
  }
  return found && songs;
}
