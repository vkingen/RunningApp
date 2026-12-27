import { requireNativeModule } from 'expo';
import type { HeadsetButton } from '../lib/gestures';

export type PhoneSong = {
  uri: string;
  file: string | null;
  title: string | null;
  artist: string | null;
  /** Milliseconds, 0 if unknown */
  duration: number;
  folder: string;
};

/** Android can't tell a single play press from pause, so they are one button. */
export type HeadsetPress = { button: HeadsetButton; hold: boolean };

/** Our own small native module, in modules/running-phone. */
type Native = {
  hasStepSensor(): boolean;
  isStepsAllowed(): boolean;
  requestStepPermission(): Promise<boolean>;
  startDailySteps(): Promise<boolean>;
  readHourlySteps(from: number, to: number): Promise<[number, number][]>;
  startLiveSteps(): boolean;
  stopLiveSteps(): void;
  listSongs(): Promise<PhoneSong[]>;
  speak(text: string, pan: number): Promise<void>;
  stopSpeaking(): void;
  /** Shows Android's own question, and gives back the ones that are gone. */
  deleteSongs(uris: string[]): Promise<string[]>;
  setOverLockScreen(on: boolean): void;
  watchScreen(on: boolean): void;
  unlock(): Promise<boolean>;
  openLockScreenPermission(): void;
  /** `alone`: no music is loaded, so our own module has to catch the buttons. */
  setHeadset(on: boolean, alone: boolean): void;
  setMicrophoneReady(on: boolean): void;
  /** High when it starts listening, low when it stops */
  beep(start: boolean): void;
  /** A timer that also runs with the screen off. Milliseconds */
  wait(ms: number): Promise<void>;
  addListener(name: 'onSteps', listener: (e: { total: number }) => void): { remove(): void };
  addListener(name: 'onHeadset', listener: (e: HeadsetPress) => void): { remove(): void };
  /** Not when a phone call wakes it */
  addListener(name: 'onScreenOn', listener: () => void): { remove(): void };
  addListener(name: 'onScreenOff', listener: () => void): { remove(): void };
};

/** What patches/ adds to expo-audio: headphone buttons while music is loaded, and music that plays on while the phone listens. */
type Audio = {
  setHeadset(on: boolean): void;
  setListening(on: boolean): void;
  addListener(name: 'headsetPress', listener: (e: HeadsetPress) => void): { remove(): void };
};

export const phone = requireNativeModule<Native>('RunningPhone');
export const audio = requireNativeModule<Audio>('ExpoAudio');
