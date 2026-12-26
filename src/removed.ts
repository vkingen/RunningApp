import { useSyncExternalStore } from 'react';
import { getPlaylist, getSetting, listPlaylists, setSetting, updatePlaylist } from './db';
import { addSongs, samePlace, type Song } from './lib/songs';
import { loadLibrary } from './library';
import { dropSong } from './music';
import { phone } from './platform/phone';

/**
 * Songs you don't want to hear any more. The app remembers them, so you can delete the files later, when you're
 * not running. Nothing is deleted without you choosing it here and saying yes to Android's own question.
 */
export type Removed = { song: Song; playlistId: number | null; playlist: string; at: number };

const listeners = new Set<() => void>();
let list: Removed[] | null = null;

export const getRemoved = () => (list ??= JSON.parse(getSetting('removedSongs') ?? '[]') as Removed[]);
export const useRemoved = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getRemoved, getRemoved);

function save(next: Removed[]) {
  list = next;
  setSetting('removedSongs', JSON.stringify(next));
  listeners.forEach((l) => l());
}

/** Out of the playlist and out of what is playing, and onto the list. Without a playlist it only does the last two. */
export function setAside(song: Song, playlistId: number | null) {
  const playlist = playlistId === null ? null : getPlaylist(playlistId);
  if (playlist) updatePlaylist({ ...playlist, songs: playlist.songs.filter((s) => !samePlace(s, song)) });
  save([{ song, playlistId: playlist?.id ?? null, playlist: playlist?.name ?? '', at: Date.now() }, ...forgetting([song])]);
  dropSong(song, playlist?.id);
}

const forgetting = (songs: Song[]) => getRemoved().filter((r) => !songs.some((s) => samePlace(s, r.song)));

/** Takes songs off the list. The files stay. */
export const forget = (songs: Song[]) => {
  if (songs.some((s) => getRemoved().some((r) => samePlace(s, r.song)))) save(forgetting(songs));
};

/** Back into the playlist each one came from. */
export function putBack(chosen: Removed[]) {
  for (const r of chosen) {
    const playlist = r.playlistId === null ? null : getPlaylist(r.playlistId);
    if (playlist) updatePlaylist({ ...playlist, songs: addSongs(playlist.songs, [r.song]) });
  }
  forget(chosen.map((r) => r.song));
}

/** Deletes the files from the phone. Gives back how many are gone. */
export async function deleteFromPhone(chosen: Removed[]) {
  const library = (await loadLibrary(false)) ?? [];
  // Folder and file name have to match exactly. A file with only the same name elsewhere is left alone.
  const files = chosen.flatMap((r) => library.find((s) => samePlace(s, r.song)) ?? []);
  const lost = chosen.filter((r) => !files.some((f) => samePlace(f, r.song))).map((r) => r.song);
  const gone = files.length ? new Set(await phone.deleteSongs(files.map((f) => f.uri))) : new Set<string>();
  const deleted = files.filter((f) => gone.has(f.uri));
  for (const song of deleted) dropSong(song);
  for (const p of listPlaylists()) {
    const songs = p.songs.filter((s) => !deleted.some((d) => samePlace(d, s)));
    if (songs.length < p.songs.length) updatePlaylist({ ...p, songs });
  }
  // Files that were already gone don't need to stay on the list either.
  forget([...deleted, ...(library.length ? lost : [])]);
  if (deleted.length) await loadLibrary(false);
  return { deleted: deleted.length, missing: library.length ? lost.length : 0 };
}
