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
  addListener: (_: string, l: (e: { total: number }) => void) => {
    steps.listener = l;
    return { remove: () => (steps.listener = null) };
  },
};
export const requireNativeModule = () => phone;
