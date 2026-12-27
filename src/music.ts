import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from 'expo-audio';
import { useSyncExternalStore } from 'react';
import { config } from './config';
import { getSetting, setSetting } from './db';
import { samePlace, type Song } from './lib/songs';
import { phone } from './platform/phone';

/** The music player. Like the recorder it lives outside the screens, so it plays on with the screen locked. */
export type MusicState = {
  queue: Song[];
  index: number;
  playing: boolean;
  /** Seconds */
  position: number;
  duration: number;
  error: string | null;
  /** The music is almost off, so you can talk to someone. */
  talking: boolean;
  ear: Ear;
  /** The playlist these songs come from, if any */
  from: number | null;
};

export type Ear = 'both' | 'left' | 'right';

/** More than a day of music. Longer lists only make starting slower. */
const MAX_QUEUE = 500;

const silent = { queue: [] as Song[], index: 0, playing: false, position: 0, duration: 0, error: null as string | null, from: null as number | null };
let state: MusicState = { ...silent, talking: false, ear: 'both' };
const quietFor = new Set<'voice' | 'ears'>();
let playlist: AudioPlaylist | null = null;
let failures = 0;
const listeners = new Set<() => void>();

function set(change: Partial<MusicState>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

export const getMusic = () => state;

export function useMusic() {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getMusic, getMusic);
}

export function onMusicChange(listener: () => void) {
  listeners.add(listener);
}

const label = (song: Song) => ({ title: song.title, artist: song.artist ?? undefined });

/** Plays the list, starting with song number `start`, and goes round again at the end. */
export async function playSongs(songs: Song[], start = 0, from: number | null = null) {
  if (songs.length === 0) return;
  const queue = [...songs.slice(start), ...songs.slice(0, start)].slice(0, MAX_QUEUE);
  stopMusic();
  failures = 0;
  try {
    // Other music apps stop when this one starts.
    await setAudioModeAsync({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
    const list = createAudioPlaylist({ sources: queue.map((s) => ({ uri: s.uri, name: s.title })), loop: 'all', updateInterval: 1000 });
    playlist = list;
    set({ ear: savedEar(), talking: false });
    applySound();
    set({ ...silent, queue, from });
    list.addListener('trackChanged', ({ currentIndex }) => {
      if (playlist !== list) return;
      set({ index: currentIndex, position: 0 });
      const song = state.queue[currentIndex];
      if (song) list.updateLockScreenMetadata(label(song));
    });
    list.addListener('playlistStatusUpdate', (status) => {
      if (playlist !== list) return;
      if ((status as { error?: unknown }).error) return skipBroken();
      if (status.currentTime > 1) failures = 0;
      set({ playing: status.playing, index: status.currentIndex, position: status.currentTime, duration: status.duration || 0 });
    });
    list.setActiveForLockScreen(true, label(queue[0]), {
      showNextTrack: true,
      showPreviousTrack: true,
      showSeekForward: false,
      showSeekBackward: false,
    });
    list.play();
  } catch (e) {
    stopMusic();
    set({ error: `Couldn’t play: ${e instanceof Error ? e.message : String(e)}` });
  }
}

/** Some files can't be played. Move on, but give up if none of them work. */
function skipBroken() {
  if (++failures > 5 || failures >= state.queue.length) {
    stopMusic();
    set({ error: 'These files can’t be played.' });
    return;
  }
  playlist?.next();
  playlist?.play();
}

export function togglePlay() {
  if (state.playing) playlist?.pause();
  else playlist?.play();
}

/**
 * Headphones keep their own idea of whether music plays, and send "play" or "pause" to match. When play/pause
 * starts a voice command instead, they'd be wrong from then on, and only every second press would come through.
 * Really stopping for a quarter of a second keeps them in step.
 */
export async function blinkMusic() {
  const list = playlist;
  if (!list || !state.playing) return;
  list.pause();
  await phone.wait(250);
  if (playlist === list) list.play();
}

export const nextSong = () => playlist?.next();

/** Goes to the start of the song, or to the song before if it has only just begun. */
export function previousSong() {
  if (state.position > 4) playlist?.seekTo(0);
  else playlist?.previous();
}

export function stopMusic() {
  const old = playlist;
  playlist = null;
  if (old) {
    old.pause();
    old.clearLockScreenControls();
    old.destroy();
  }
  set(silent);
}

/** Takes a song out of what is playing now. With `from`, only when that playlist is playing. */
export function dropSong(song: Song, from?: number) {
  if (from !== undefined && state.from !== from) return;
  const at = state.queue.findIndex((s) => samePlace(s, song));
  if (at < 0) return;
  if (state.queue.length === 1) return stopMusic();
  const queue = state.queue.filter((_, i) => i !== at);
  const index = (at < state.index ? state.index - 1 : state.index) % queue.length;
  set({ queue, index });
  playlist?.remove(at);
  playlist?.updateLockScreenMetadata(label(queue[index]));
}

/** How loud the music stays while the phone listens or speaks (0 to 1). */
export const quietMusic = () => Number(getSetting('quietMusic') ?? config.musicUnderVoice);

export function setQuietMusic(volume: number) {
  setSetting('quietMusic', String(volume));
  applySound();
}

/** Turns the music down while the voice speaks or the phone listens, and up again after. */
export function duck(on: boolean, reason: 'voice' | 'ears' = 'voice') {
  if (on) quietFor.add(reason);
  else quietFor.delete(reason);
  applySound();
}

export function setTalking(on: boolean) {
  set({ talking: on });
  applySound();
}

const savedEar = () => (getSetting('ear') as Ear | null) ?? 'both';

/** Plays music and voice in one ear, so the other stays free for traffic or company. */
export function setEar(ear: Ear) {
  setSetting('ear', ear);
  set({ ear });
  applySound();
}

/** `setEar` on the player is our own addition, see patches/. The PC version doesn't have it. */
function applySound() {
  if (!playlist) return;
  playlist.volume = state.talking ? Math.min(config.musicWhileTalking, quietFor.size ? quietMusic() : 1) : quietFor.size ? quietMusic() : 1;
  (playlist as { setEar?: (ear: Ear) => void }).setEar?.(savedEar());
}
