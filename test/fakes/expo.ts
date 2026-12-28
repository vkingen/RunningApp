/** Stands in for our own phone module: the voice and the step counter. */
export const spoken: string[] = [];
export let lastPan = 0;
let done: () => void = () => {};
export const finishSpeaking = async () => {
  done();
  await Promise.resolve();
  await Promise.resolve();
};
export const steps = { listener: null as null | ((e: { total: number }) => void), allowed: true, hours: [] as [number, number][] };

/** The lock screen and headphone buttons */
export const hands = {
  overLock: false, unlocks: true, own: '', music: '', listening: false, deletable: true, microphone: false, screenOn: true, beeps: 0,
  listeners: {} as Record<string, (e: any) => void>,
};
const audio = {
  setHeadset: (wanted: string) => void (hands.music = wanted),
  setListening: (on: boolean) => void (hands.listening = on),
  addListener: (name: string, l: (e: any) => void) => void (hands.listeners[name] = l),
};

const phone = {
  hasStepSensor: () => true,
  isStepsAllowed: () => steps.allowed,
  requestStepPermission: async () => steps.allowed,
  startDailySteps: async () => true,
  readHourlySteps: async () => steps.hours,
  startLiveSteps: () => steps.allowed,
  stopLiveSteps: () => {},
  speak: (text: string, pan: number) => {
    spoken.push(text);
    lastPan = pan;
    return new Promise<void>((r) => (done = r));
  },
  stopSpeaking: () => {},
  setOverLockScreen: (on: boolean) => void (hands.overLock = on),
  unlock: async () => hands.unlocks,
  setHeadset: (wanted: string, alone: boolean) => void (hands.own = alone ? wanted : ''),
  deleteSongs: async (uris: string[]) => (hands.deletable ? uris : []),
  setMicrophoneReady: (on: boolean) => void (hands.microphone = on),
  voiceState: () => ({ screenOn: hands.screenOn, microphone: hands.microphone ? 'on' : 'off' }),
  beep: () => void hands.beeps++,
  wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  addListener: (name: string, l: (e: any) => void) => {
    if (name !== 'onSteps') {
      hands.listeners[name] = l;
      return { remove: () => {} };
    }
    steps.listener = l;
    return { remove: () => (steps.listener = null) };
  },
};
export const requireNativeModule = (name: string) => (name === 'ExpoAudio' ? audio : phone);
