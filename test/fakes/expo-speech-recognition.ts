/** A recogniser that hears what the test tells it. */
export const ears = { on: {} as Record<string, (e?: any) => void>, listening: false, allowed: true, screenOff: false };
export const say = (text: string) => {
  ears.on.result({ isFinal: true, results: [{ transcript: text }] });
  ears.listening = false;
  ears.on.end();
};
export const ExpoSpeechRecognitionModule = {
  addListener: (name: string, l: (e?: any) => void) => void (ears.on[name] = l),
  isRecognitionAvailable: () => true,
  supportsOnDeviceRecognition: () => false,
  getPermissionsAsync: async () => ({ granted: ears.allowed }),
  // Like Android: the answer to a question only comes when the screen is on.
  requestPermissionsAsync: () => (ears.screenOff ? new Promise(() => {}) : Promise.resolve({ granted: ears.allowed })),
  start: () => void (ears.listening = true),
  abort: () => void (ears.listening = false),
};
