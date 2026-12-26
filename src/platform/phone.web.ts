import { onStep, pastSteps } from './simulator.web';

/** PC version only: pretend steps, and the browser's own voice. */
export const phone = {
  hasStepSensor: () => true,
  isStepsAllowed: () => true,
  requestStepPermission: async () => true,
  startDailySteps: async () => true,
  readHourlySteps: async (from: number, to: number) => pastSteps(from, to),
  startLiveSteps: () => true,
  stopLiveSteps: () => {},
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
  addListener(_name: 'onSteps', listener: (e: { total: number }) => void) {
    onStep((total) => listener({ total }));
    return { remove: () => onStep(null) };
  },
};
