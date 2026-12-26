import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { T0 } from './simulate';

vi.mock('../src/library', () => ({ loadLibrary: async () => [] }));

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
const song = (title: string) => ({ uri: title, title, artist: null, duration: 0, folder: '' }) as any;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  delete (globalThis as any).disk;
});
afterEach(() => vi.useRealTimers());

it('leaves the lock screen and headphones alone without a run', async () => {
  const { hands, free, recorder } = await openApp();
  await free.chooseHeadset('previous');
  expect(hands).toMatchObject({ overLock: false, own: 'off', music: 'off', microphone: false });
  await recorder.startRun();
  expect(hands).toMatchObject({ overLock: true, own: 'previous', music: 'off', microphone: true });
  recorder.finishRun();
  expect(hands).toMatchObject({ overLock: false, own: 'off', music: 'off', microphone: false });
});

it('hands the buttons to the music player while music is loaded', async () => {
  const { hands, free, recorder, music } = await openApp();
  await free.chooseHeadset('next');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  expect(hands).toMatchObject({ own: 'off', music: 'next' });
  music.stopMusic();
  expect(hands).toMatchObject({ own: 'next', music: 'off' });
});

it('listens after the chosen button only, and obeys', async () => {
  const { hands, ears, say, players, free, recorder, music } = await openApp();
  await free.chooseHeadset('previous');
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  hands.listeners.headsetPress({ button: 'next' });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(false);
  hands.listeners.headsetPress({ button: 'previous' });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(true);
  expect(hands.beeps).toBe(1);
  const player = players[players.length - 1];
  expect(player.volume).toBeLessThan(1);
  say('next song');
  await vi.advanceTimersByTimeAsync(0);
  expect(player.index).toBe(1);
  expect(player.volume).toBe(1);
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
