import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { getSetting, isOn, setSetting } from './db';
import { allowListening, getListening, listen, takeBack } from './listening';
import { BETWEEN_MS, gestureReader, isNormal, normal, readMap, uses, type Gesture, type HeadsetAction, type HeadsetButton, type HeadsetMap, type Slot } from './lib/gestures';
import { getMusic, nextSong, onMusicChange, previousSong, setTalking, togglePlay } from './music';
import { audio, phone } from './platform/phone';
import { getRecorder, onRecorderChange } from './recorder';

/**
 * Controls you can use without looking: a big button over the lock screen, the power button, and the
 * buttons on your headphones. What each headphone press does is one table (see lib/gestures.ts), chosen on the Voice page.
 */
type HandsFree = {
  /** The phone was locked, so the big button is showing. */
  armed: boolean;
  headset: HeadsetMap;
  /** The last headphone press that reached the app */
  pressed: { slot: Slot; at: number } | null;
  /** Time between the last two presses of play/pause (milliseconds) */
  gap: number | null;
};

let state: HandsFree = { armed: false, headset: normal, pressed: null, gap: null };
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
  set({ headset: readMap(getSetting('headsetMap'), getSetting('headset')) });
  // With music loaded the music player gets the buttons, otherwise our own module does.
  audio.addListener('headsetPress', (e) => read(e.button, e.hold));
  phone.addListener('onHeadset', (e) => read(e.button, e.hold));
  phone.addListener('onScreenOff', () => isOn('lockButton') && set({ armed: true }));
  // Apps can't hear the power button, but they can hear that the screen came on.
  phone.addListener('onScreenOn', () => isOn('powerButton') && getListening().status === 'idle' && press());
  onMusicChange(() => sync());
  onRecorderChange(() => sync());
  // Android only hands out the microphone while the app is open, so try again whenever it comes back.
  AppState.addEventListener('change', (s) => s === 'active' && sync(true));
  sync();
}

const running = () => getRecorder().status !== 'idle';

/** Tells Android what we want, but only when that changed. */
export function sync(again = false) {
  const active = testing || running();
  const alone = getMusic().queue.length === 0;
  const speech = uses(state.headset, 'speak');
  const over = active && isOn('lockButton');
  // Unless you changed something, Android's own handling is fine. Without music only speech is left to do.
  const headset = testing || (alone ? active && speech : !isNormal(state.headset));
  const power = active && isOn('powerButton');
  const microphone = active && (speech || power);
  const next = [over, headset, alone, microphone, power].join();
  if (next === applied && !(again && microphone)) return;
  applied = next;
  phone.setOverLockScreen(over);
  phone.watchScreen(over || power);
  audio.setHeadset(headset && !alone);
  phone.setHeadset(headset, alone);
  phone.setMicrophoneReady(microphone);
  if (!over && state.armed) set({ armed: false });
}

/** How long one press waits to see if another follows (milliseconds). */
export const pressGap = () => Number(getSetting('pressGap') ?? BETWEEN_MS);
export const setPressGap = (ms: number) => setSetting('pressGap', String(ms));

const presses: Gesture[] = ['once', 'twice', 'three', 'hold'];

const read = gestureReader({
  // The test page shows every kind of press, also the ones that do nothing.
  used: () => presses.filter((g) => testing || state.headset[`playPause.${g}`] !== 'none'),
  between: pressGap,
  wait: (ms) => phone.wait(ms),
  // Only listening can be taken back: a song that started has started.
  undo: (slot) => state.headset[slot] === 'speak' && takeBack(),
  onGap: (gap) => set({ gap }),
  onSlot: (slot) => {
    set({ pressed: { slot, at: Date.now() } });
    act(state.headset[slot], slot.split('.')[0] as HeadsetButton);
  },
});

function act(action: HeadsetAction, button: HeadsetButton) {
  if (action === 'speak') {
    // Android only lets the app hear you during a run or while it's open. Otherwise the button just does its usual thing.
    if (testing || running() || AppState.currentState === 'active') press();
    else act(button, button);
  }
  if (!getMusic().queue.length) return;
  if (action === 'playPause') togglePlay();
  if (action === 'next') nextSong();
  if (action === 'previous') previousSong();
  if (action === 'talk') setTalking(!getMusic().talking);
}

/** A press without looking: a short tone says it was noticed. */
export function press() {
  if (getListening().status === 'idle') phone.beep(true);
  listen();
}

/** The test page lets every headphone button through, and works without a run. */
export function setTesting(on: boolean) {
  testing = on;
  if (on) set({ pressed: null, gap: null });
  sync();
}

/** Returns false when the microphone isn't allowed; the choice is kept, but can't work yet. */
export async function chooseHeadset(change: Partial<HeadsetMap>) {
  const headset = { ...state.headset, ...change };
  setSetting('headsetMap', JSON.stringify(headset));
  set({ headset });
  const allowed = !uses(headset, 'speak') || (await allowListening());
  sync(true);
  return allowed;
}

/** Returns false when the microphone isn't allowed. */
export async function choosePower(on: boolean) {
  const allowed = !on || (await allowListening());
  sync(true);
  return allowed;
}

/** Leaves the big button. Android asks for your fingerprint or code first if the phone is locked. */
export async function openApp() {
  if (await phone.unlock()) set({ armed: false });
}
