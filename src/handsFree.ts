import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getSetting, isOn, setSetting } from './db';
import { oncePerPress, readButton, type HeadsetButton } from './lib/gestures';
import { allowListening, getListening, listen, lookForOfflineSpeech } from './listening';
import { blinkMusic, getMusic, onMusicChange } from './music';
import { audio, phone } from './platform/phone';
import { getRecorder, onRecorderChange } from './recorder';

/**
 * Controls you can use without looking: a big button over the lock screen, and one button on your headphones
 * that starts a voice command. The other headphone buttons control the music as they always do.
 */
type HandsFree = {
  /** The phone was locked, so the big button is showing. */
  armed: boolean;
  /** The headphone button that starts a voice command */
  button: HeadsetButton | null;
  /** Waiting for you to press the button you want */
  choosing: boolean;
};

let state: HandsFree = { armed: false, button: null, choosing: false };
let testing = false;
let started = false;
let applied = '';
const listeners = new Set<() => void>();

function set(change: Partial<HandsFree>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

const get = () => state;
export const isArmed = () => state.armed;
export const useHandsFree = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, get, get);

/** Call once when the app opens. */
export function startHandsFree() {
  if (started) return;
  started = true;
  set({ button: readButton(getSetting('voiceButton'), getSetting('headsetMap'), getSetting('headset')) });
  // With music loaded the music player gets the buttons, otherwise our own module does.
  audio.addListener('headsetPress', (e) => pressed(e.button));
  phone.addListener('onHeadset', (e) => pressed(e.button));
  phone.addListener('onScreenOff', () => set({ armed: true }));
  onMusicChange(() => sync());
  onRecorderChange(() => sync());
  // Android only hands out the microphone while the app is open, so try again whenever it comes back.
  AppState.addEventListener('change', (s) => s === 'active' && sync(true));
  sync();
  lookForOfflineSpeech();
}

/** Tells Android what we want, but only when that changed. */
export function sync(again = false) {
  const active = testing || getRecorder().status !== 'idle';
  const alone = getMusic().queue.length === 0;
  const over = active && isOn('lockButton');
  // Only the chosen button, and only while a voice command can work. Everything else is Android's own.
  const wanted = state.choosing ? 'any' : active ? (state.button ?? '') : '';
  const microphone = active && state.button !== null;
  const next = [over, wanted, alone, microphone].join();
  if (next === applied && !(again && microphone)) return;
  applied = next;
  phone.setOverLockScreen(over);
  audio.setHeadset(wanted);
  phone.setHeadset(wanted, alone);
  phone.setMicrophoneReady(microphone);
  if (!over && state.armed) set({ armed: false });
}

const pressed = oncePerPress(async (button) => {
  const choosing = state.choosing;
  if (choosing) keep(button);
  const starting = !choosing && getListening().status === 'idle';
  // Another press while it listens: stop listening first, so the music is back before the blink.
  if (!choosing) starting ? phone.beep(true) : listen();
  if (button === 'playPause') await blinkMusic();
  if (starting) listen();
});

function keep(button: HeadsetButton | null) {
  setSetting('voiceButton', button ?? 'none');
  set({ button, choosing: false });
  sync(true);
}

/** Waits for a press and makes that button the one for voice. Says what came of it. */
export async function chooseButton(): Promise<'chosen' | 'nothing' | 'stopped' | 'notAllowed'> {
  if (!(await allowListening())) return 'notAllowed';
  const before = state;
  set({ choosing: true });
  sync();
  for (let waited = 0; waited < 15_000 && state.choosing; waited += 250) await phone.wait(250);
  if (!state.choosing) return cancelled ? ((cancelled = false), 'stopped') : 'chosen';
  set({ button: before.button, choosing: false });
  sync();
  return 'nothing';
}

let cancelled = false;
export function stopChoosing() {
  if (!state.choosing) return;
  cancelled = true;
  set({ choosing: false });
  sync();
}

/** Every headphone button controls the music again. */
export const noButton = () => keep(null);

/** A press without looking: a short tone says it was noticed. */
export function press() {
  if (getListening().status === 'idle') phone.beep(true);
  listen();
}

/** The test page works without a run. */
export function setTesting(on: boolean) {
  testing = on;
  if (!on) stopChoosing();
  sync();
}

/** Leaves the big button. Android asks for your fingerprint or code first if the phone is locked. */
export async function openApp() {
  if (await phone.unlock()) set({ armed: false });
}
