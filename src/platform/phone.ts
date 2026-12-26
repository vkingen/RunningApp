import { requireNativeModule } from 'expo';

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
export type HeadsetButton = 'playPause' | 'next' | 'previous';
export type HeadsetMode = 'off' | 'any' | HeadsetButton;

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
  setOverLockScreen(on: boolean): void;
  unlock(): Promise<boolean>;
  openLockScreenPermission(): void;
  setHeadset(mode: HeadsetMode, alone: boolean): void;
  setMicrophoneReady(on: boolean): void;
  /** High when it starts listening, low when it stops */
  beep(start: boolean): void;
  /** A timer that also runs with the screen off. Milliseconds */
  wait(ms: number): Promise<void>;
  addListener(name: 'onSteps', listener: (e: { total: number }) => void): { remove(): void };
  addListener(name: 'onHeadset', listener: (e: { button: HeadsetButton }) => void): { remove(): void };
  addListener(name: 'onScreenOff', listener: () => void): { remove(): void };
};

/** What patches/ adds to expo-audio: headphone buttons while music is loaded. */
type Audio = {
  setHeadset(mode: HeadsetMode): void;
  addListener(name: 'headsetPress', listener: (e: { button: HeadsetButton }) => void): { remove(): void };
};

export const phone = requireNativeModule<Native>('RunningPhone');
export const audio = requireNativeModule<Audio>('ExpoAudio');
