import { useSyncExternalStore } from 'react';
import { addNote, changeNote, deleteNote, listNotes, type Note } from './db';
import { currentRun, getRecorder } from './recorder';
import { deleteRecordings } from './platform/recordings';

/** Things to remember and places you marked, newest first. */
let notes: Note[] | null = null;
const listeners = new Set<() => void>();
const reload = () => {
  notes = listNotes();
  listeners.forEach((l) => l());
};
const get = () => (notes ??= listNotes());

export const useNotes = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, get, get);

/** Saves it with where you are, and with the run if you're on one. */
export function keepNote(kind: Note['kind'], text: string, audio: string[] = []) {
  const { lastPoint, lastPointAt, tracker } = getRecorder();
  const here = lastPoint && Date.now() - lastPointAt < 60_000 ? lastPoint : kind === 'mark' ? lastPoint : null;
  const id = addNote({ t: Date.now(), kind, text, audio, lat: here?.lat ?? null, lon: here?.lon ?? null, distanceM: tracker?.distanceM ?? null, runId: currentRun() });
  reload();
  return id;
}

export function rewriteNote(id: number, text: string) {
  changeNote(id, text);
  reload();
}

export function removeNote({ id, audio }: Note) {
  deleteNote(id);
  deleteRecordings(audio);
  reload();
}
/** After a backup was put back, or a run deleted */
export const refreshNotes = reload;
