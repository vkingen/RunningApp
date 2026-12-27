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

it('leaves the lock screen and headphones alone without a run', async () => {
  const { hands, free, recorder } = await openApp();
  await free.chooseHeadset({ 'previous.once': 'speak' });
  expect(hands).toMatchObject({ overLock: false, own: false, music: false, microphone: false });
  await recorder.startRun();
  expect(hands).toMatchObject({ overLock: true, own: true, music: false, microphone: true });
  recorder.finishRun();
  expect(hands).toMatchObject({ overLock: false, own: false, music: false, microphone: false });
});

it('hands the buttons to the music player while music is loaded', async () => {
  const { hands, free, recorder, music } = await openApp();
  await free.chooseHeadset({ 'next.once': 'speak' });
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  expect(hands).toMatchObject({ own: false, music: true });
  music.stopMusic();
  expect(hands).toMatchObject({ own: true, music: false });
});

it('listens after the chosen button only, and obeys', async () => {
  const { hands, ears, say, players, free, recorder, music } = await openApp();
  await free.chooseHeadset({ 'previous.once': 'speak' });
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  hands.listeners.headsetPress({ button: 'next' });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(false);
  expect(players[players.length - 1].index).toBe(1);
  hands.listeners.headsetPress({ button: 'previous' });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(true);
  expect(hands.beeps).toBe(1);
  const player = players[players.length - 1];
  expect(player.volume).toBeLessThan(1);
  say('next song');
  await vi.advanceTimersByTimeAsync(0);
  expect(player.index).toBe(0);
  // It keeps listening for more, so the music stays low for a moment.
  await vi.advanceTimersByTimeAsync(9000);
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

it('goes on listening until eight quiet seconds, or until told to stop', async () => {
  const { ears, say, free, recorder, music, players } = await openApp();
  const { finishSpeaking } = await import('expo' as any);
  const { getListening } = await import('../src/listening');
  await free.chooseHeadset({ 'previous.once': 'speak' });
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
  await free.chooseHeadset({ 'playPause.twice': 'speak' });
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  music.setQuietMusic(0.4);
  ears.screenOff = true;
  hands.listeners.headsetPress({ button: 'playPause', hold: false });
  await vi.advanceTimersByTimeAsync(200);
  hands.listeners.headsetPress({ button: 'playPause', hold: false });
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

it('keeps the press you chose in 0.8, and gives it one job', async () => {
  vi.resetModules();
  const { setSetting } = await import('../src/db');
  setSetting('headset', 'next');
  const { hands, ears, free, recorder, music, players } = await openApp();
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  hands.listeners.headsetPress({ button: 'next', hold: false });
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(true);
  expect(players[players.length - 1].index).toBe(0);
  await free.chooseHeadset({ 'next.once': 'next' });
  // Nothing special left, so Android handles the buttons itself again.
  expect(hands).toMatchObject({ own: false, music: false, microphone: false });
});

it('keeps one press for voice and two for play/pause apart, also when the second is slow', async () => {
  const { hands, ears, free, recorder, music, players } = await openApp();
  await free.chooseHeadset({ 'playPause.once': 'speak', 'playPause.twice': 'playPause' });
  await recorder.startRun();
  await music.playSongs([song('A'), song('B')]);
  const player = players[players.length - 1];
  const click = async (then: number) => {
    hands.listeners.headsetPress({ button: 'playPause', hold: false });
    await vi.advanceTimersByTimeAsync(then);
  };
  await click(600);
  expect(ears.listening).toBe(false);
  await click(0);
  expect(player.playing).toBe(false);
  expect(ears.listening).toBe(false);

  await vi.advanceTimersByTimeAsync(5000);
  await click(1100);
  expect(ears.listening).toBe(true);
  await click(0);
  expect(ears.listening).toBe(false);
  expect(player.playing).toBe(true);
  expect(player.volume).toBe(1);

  await vi.advanceTimersByTimeAsync(5000);
  await click(800);
  expect(ears.listening).toBe(true);
  expect(player.playing).toBe(true);
});

it('listens when the power button wakes the phone during a run, if you turned that on', async () => {
  const { hands, ears, free, recorder } = await openApp();
  const { setSetting } = await import('../src/db');
  await recorder.startRun();
  expect(hands).toMatchObject({ watching: true, microphone: false });
  hands.listeners.onScreenOn({});
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(false);
  setSetting('powerButton', '1');
  await free.choosePower(true);
  expect(hands.microphone).toBe(true);
  hands.listeners.onScreenOff({});
  hands.listeners.onScreenOn({});
  await vi.advanceTimersByTimeAsync(0);
  expect(ears.listening).toBe(true);
  recorder.finishRun();
  expect(hands).toMatchObject({ watching: false, microphone: false });
});
