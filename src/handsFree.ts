import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getSetting, isOn, setSetting } from './db';
import { allowListening, getListening, listen } from './listening';
import { getMusic, onMusicChange } from './music';
import { audio, phone, type HeadsetButton } from './platform/phone';
import { getRecorder, onRecorderChange } from './recorder';

/**
 * Two ways to give a voice command without looking: a big button over the lock screen, and a button on your
 * headphones. Both work during a run and on the test page, and are off the rest of the time.
 */
export type HeadsetChoice = 'off' | HeadsetButton;

type HandsFree = {
  /** The phone was locked, so the big button is showing. */
  armed: boolean;
  headset: HeadsetChoice;
  /** The last headphone button that reached the app */
  pressed: HeadsetButton | null;
  presses: number;
};

let state: HandsFree = { armed: false, headset: 'off', pressed: null, presses: 0 };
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
  set({ headset: (getSetting('headset') as HeadsetChoice | null) ?? 'off' });
  // With music loaded the music player gets the buttons, otherwise our own module does.
  audio.addListener('headsetPress', (e) => onPress(e.button));
  phone.addListener('onHeadset', (e) => onPress(e.button));
  phone.addListener('onScreenOff', () => set({ armed: true }));
  onMusicChange(() => sync());
  onRecorderChange(() => sync());
  // Android only hands out the microphone while the app is open, so try again whenever it comes back.
  AppState.addEventListener('change', (s) => s === 'active' && sync(true));
  sync();
}

/** Tells Android what we want, but only when that changed. */
export function sync(again = false) {
  const active = testing || getRecorder().status !== 'idle';
  const over = active && isOn('lockButton');
  const mode = !active ? 'off' : testing ? 'any' : state.headset;
  const alone = getMusic().queue.length === 0;
  const microphone = active && state.headset !== 'off';
  const next = [over, mode, alone, microphone].join();
  if (next === applied && !(again && microphone)) return;
  applied = next;
  phone.setOverLockScreen(over);
  audio.setHeadset(alone ? 'off' : mode);
  phone.setHeadset(mode, alone);
  phone.setMicrophoneReady(microphone);
  if (!over && state.armed) set({ armed: false });
}

function onPress(button: HeadsetButton) {
  set({ pressed: button, presses: button === state.pressed ? state.presses + 1 : 1 });
  if (button === state.headset) press();
}

/** A press without looking: a short tone says it was noticed. */
export function press() {
  if (getListening().status === 'idle') phone.beep(true);
  listen();
}

/** The test page lets every headphone button through, and works without a run. */
export function setTesting(on: boolean) {
  testing = on;
  if (on) set({ pressed: null });
  sync();
}

/** Returns false when the microphone isn't allowed; the choice is kept, but can't work yet. */
export async function chooseHeadset(headset: HeadsetChoice) {
  setSetting('headset', headset);
  set({ headset });
  const allowed = headset === 'off' || (await allowListening());
  sync(true);
  return allowed;
}

/** Leaves the big button. Android asks for your fingerprint or code first if the phone is locked. */
export async function openApp() {
  if (await phone.unlock()) set({ armed: false });
}
