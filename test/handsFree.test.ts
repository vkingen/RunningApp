import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { T0 } from './simulate';

vi.mock('../src/library', () => ({ getLibrary: () => null, loadLibrary: async () => ['A', 'B', 'C'].map((t) => ({ uri: t, title: t, artist: null, duration: 200, folder: '', file: t })) }));

async function openApp() {
  vi.resetModules();
  const { hands, spoken } = await import('expo' as any);
  const { ears, say } = await import('expo-speech-recognition' as any);
  const { players } = await import('expo-audio' as any);
  const free = await import('../src/handsFree');
  const recorder = await import('../src/recorder');
  const music = await import('../src/music');
  free.startHandsFree();
  await vi.runAllTimersAsync();
  return { hands, spoken, ears, say, players, free, recorder, music };
}
const song = (title: string) => ({ uri: title, title, artist: null, duration: 0, folder: '', file: title }) as any;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  delete (globalThis as any).disk;
});
afterEach(() => vi.useRealTimers());

/** Presses the button the app asks for. */
async function choose(free: any, hands: any, button: string) {
  const result = free.chooseButton();
  await vi.advanceTimersByTimeAsync(0);
  hands.listeners.onHeadset({ button });
  await vi.advanceTimersByTimeAsync(1000);
  return result;
}

it('leaves the lock screen and headphones alone without a run', async () => {
  const { hands, free, recorder } = await openApp();
  expect(await choose(free, hands, 'previous')).toBe('chosen');
  expect(hands).toMatchObject({ overLock: false, own: '', music: '', microphone: false });
  await recorder.startRun();
  expect(hands).toMatchObject({ overLock: true, own: 'previous', microphone: true });
  recorder.finishRun();
  expect(hands).toMatchObject({ overLock: false, own: '', music: '', microphone: false });
});

it('takes only the chosen button, and gives them all back when you want none', async () => {
  const { hands, free, recorder, music } = await openApp();
  await choose(free, hands, 'next');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  expect(hands).toMatchObject({ own: '', music: 'next' });
  music.stopMusic();
  expect(hands).toMatchObject({ own: 'next' });
  free.noButton();
  expect(hands).toMatchObject({ own: '', music: '', microphone: false });
});

it('says so when no press arrives, and keeps the old choice', async () => {
  const { hands, free, recorder } = await openApp();
  await choose(free, hands, 'next');
  const result = free.chooseButton();
  await vi.advanceTimersByTimeAsync(0);
  expect(hands.own).toBe('any');
  await vi.advanceTimersByTimeAsync(16_000);
  expect(await result).toBe('nothing');
  const stopped = free.chooseButton();
  await vi.advanceTimersByTimeAsync(500);
  free.stopChoosing();
  await vi.advanceTimersByTimeAsync(500);
  expect(await stopped).toBe('stopped');
  await recorder.startRun();
  expect(hands.own).toBe('next');
});

it('listens after every press of play/pause, with the music stopping only for a blink', async () => {
  const { hands, ears, say, players, free, recorder, music } = await openApp();
  await choose(free, hands, 'playPause');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  await vi.advanceTimersByTimeAsync(0);
  const player = players[players.length - 1];
  const press = async () => {
    hands.listeners.headsetPress({ button: 'playPause' });
    await vi.advanceTimersByTimeAsync(0);
  };
  const beeps = hands.beeps;
  await press();
  // This is what keeps the headphones in step.
  expect(player.playing).toBe(false);
  expect(hands.beeps).toBe(beeps + 1);
  await vi.advanceTimersByTimeAsync(300);
  expect(player).toMatchObject({ playing: true, volume: 0.2 });
  expect(ears.listening).toBe(true);
  say('next song');
  await vi.advanceTimersByTimeAsync(0);
  expect(player.index).toBe(1);

  await vi.advanceTimersByTimeAsync(2000);
  await press();
  await vi.advanceTimersByTimeAsync(300);
  expect(ears.listening).toBe(false);
  expect(player).toMatchObject({ playing: true, volume: 1 });

  await vi.advanceTimersByTimeAsync(2000);
  await press();
  await vi.advanceTimersByTimeAsync(300);
  expect(ears.listening).toBe(true);
});

it('shows the big button after locking, until you unlock', async () => {
  const { hands, free, recorder } = await openApp();
  const { openApp: unlock, isArmed: armed } = free;
  await recorder.startRun();
  hands.listeners.onScreenOff({});
  expect(armed()).toBe(true);
  hands.unlocks = false;
  await unlock();
  expect(armed()).toBe(true);
  hands.unlocks = true;
  await unlock();
  expect(armed()).toBe(false);
  hands.listeners.onScreenOff({});
  recorder.finishRun();
  expect(armed()).toBe(false);
});

it('goes on listening until eight quiet seconds, or until told to stop', async () => {
  const { hands, ears, say, free, recorder, music, players } = await openApp();
  const { finishSpeaking } = await import('expo' as any);
  const { getListening } = await import('../src/listening');
  await choose(free, hands, 'previous');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B'), song('C')]);
  const player = players[players.length - 1];
  free.press();
  await vi.advanceTimersByTimeAsync(0);
  say('next song');
  await vi.advanceTimersByTimeAsync(500);
  expect(ears.listening).toBe(true);
  expect(player.volume).toBeLessThan(1);
  say('left ear');
  await vi.advanceTimersByTimeAsync(500);
  expect(player.ear).toBe('left');
  // Talking to someone else changes nothing, and doesn't give it more time.
  await vi.advanceTimersByTimeAsync(3000);
  say('nice weather today');
  await vi.advanceTimersByTimeAsync(500);
  expect(getListening().status).toBe('listening');
  await vi.advanceTimersByTimeAsync(5500);
  expect(getListening().status).toBe('idle');
  expect(ears.listening).toBe(false);
  expect(player.volume).toBe(1);

  // A spoken answer comes first, then the eight seconds begin.
  free.press();
  await vi.advanceTimersByTimeAsync(0);
  say('how far');
  await vi.advanceTimersByTimeAsync(9000);
  expect(ears.listening).toBe(false);
  await finishSpeaking();
  await vi.advanceTimersByTimeAsync(500);
  expect(ears.listening).toBe(true);
  say('stop listening');
  await vi.advanceTimersByTimeAsync(0);
  expect(getListening().status).toBe('idle');
});

it('plays a playlist by a name that is only roughly right', async () => {
  const { say, free, recorder, players } = await openApp();
  const db = await import('../src/db');
  db.createPlaylist('Løbetur', [song('A')]);
  db.createPlaylist('Friday run', [song('B'), song('C')]);
  await recorder.startRun();
  free.press();
  await vi.advanceTimersByTimeAsync(0);
  say('playlist friday fun');
  await vi.advanceTimersByTimeAsync(100);
  expect(players[players.length - 1].sources.map((s: any) => s.uri)).toEqual(['B', 'C']);
});

it('listens with the screen off, and keeps the music going softly', async () => {
  const { hands, ears, free, recorder, music, players } = await openApp();
  const { finishSpeaking } = await import('expo' as any);
  await choose(free, hands, 'next');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  music.setQuietMusic(0.4);
  ears.screenOff = true;
  hands.listeners.headsetPress({ button: 'next' });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(true);
  expect(hands.listening).toBe(true);
  expect(players[players.length - 1]).toMatchObject({ playing: true, volume: 0.4, index: 0 });
  await vi.advanceTimersByTimeAsync(9000);
  expect(hands.listening).toBe(false);
  // It says that it heard nothing, and only then the music comes back.
  await finishSpeaking();
  expect(players[players.length - 1].volume).toBe(1);
});

it('keeps the button you chose in an older version', async () => {
  vi.resetModules();
  const { setSetting } = await import('../src/db');
  setSetting('headsetMap', JSON.stringify({ 'playPause.once': 'speak', 'playPause.twice': 'playPause' }));
  const { hands, recorder } = await openApp();
  await recorder.startRun();
  expect(hands.own).toBe('playPause');
});
