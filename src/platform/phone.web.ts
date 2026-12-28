import type { HeadsetButton } from '../lib/gestures';
import { onStep, pastSteps } from './simulator.web';

export type HeadsetPress = { button: HeadsetButton };
export type Wanted = HeadsetButton | 'any' | '';

let overLock = false;
let caught: Wanted = '';
let onHeadset: (e: HeadsetPress) => void = () => {};
let onScreenOff = () => {};

/** False when a real phone would only show its normal lock screen. */
export function lockPhone() {
  if (overLock) onScreenOff();
  return overLock;
}

/** False when the button would control the music instead. */
export function pressHeadset(button: HeadsetButton) {
  if (caught !== 'any' && caught !== button) return false;
  onHeadset({ button });
  return true;
}

function beep(start: boolean) {
  const sound = new AudioContext();
  const tone = sound.createOscillator();
  const volume = sound.createGain();
  volume.gain.value = 0.15;
  tone.frequency.value = start ? 880 : 440;
  tone.connect(volume).connect(sound.destination);
  tone.onended = () => sound.close();
  tone.start();
  tone.stop(sound.currentTime + 0.12);
}

/** On the PC our own module catches every button, with or without music. */
export const audio = { setHeadset: (_: Wanted) => {}, setListening: (_: boolean) => {}, addListener: (_name: string, _l: (e: HeadsetPress) => void) => {} };

/** PC version only: pretend steps, and the browser's own voice. */
export const phone = {
  hasStepSensor: () => true,
  isStepsAllowed: () => true,
  requestStepPermission: async () => true,
  startDailySteps: async () => true,
  readHourlySteps: async (from: number, to: number) => pastSteps(from, to),
  startLiveSteps: () => true,
  stopLiveSteps: () => {},
  listSongs: async () => [],
  // A browser can't delete your files.
  deleteSongs: async (_uris: string[]): Promise<string[]> => [],
  speak: (text: string, _pan: number) =>
    new Promise<void>((resolve) => {
      const say = new SpeechSynthesisUtterance(text);
      say.lang = 'en-GB';
      say.onend = () => resolve();
      say.onerror = () => resolve();
      window.speechSynthesis.speak(say);
      // Browsers without a voice never answer.
      setTimeout(resolve, 2000 + text.length * 120);
    }),
  stopSpeaking: () => window.speechSynthesis.cancel(),
  voiceState: () => ({ screenOn: true, microphone: 'on' }),
  setOverLockScreen: (on: boolean) => void (overLock = on),
  unlock: async () => true,
  openLockScreenPermission: () => window.alert('On a Xiaomi phone, this opens the app’s permissions.'),
  setHeadset: (wanted: Wanted, _alone: boolean) => void (caught = wanted),
  setMicrophoneReady: (_on: boolean) => {},
  beep,
  wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  addListener(name: 'onSteps' | 'onHeadset' | 'onScreenOff', listener: (e: any) => void) {
    if (name === 'onHeadset') onHeadset = listener;
    if (name === 'onScreenOff') onScreenOff = () => listener({});
    if (name !== 'onSteps') return { remove: () => {} };
    onStep((total) => listener({ total }));
    return { remove: () => onStep(null) };
  },
};
