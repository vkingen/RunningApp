/** A recogniser that hears what the test tells it. */
export const ears = { on: {} as Record<string, (e?: any) => void>, listening: false, records: false, installed: [] as string[], options: [] as any[], allowed: true, screenOff: false };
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
  start: (options: any) => {
    ears.listening = true;
    ears.options.push(options);
  },
  supportsRecording: () => ears.records,
  getSupportedLocales: async () => ({ locales: [], installedLocales: ears.installed }),
  stop: () => {
    if (!ears.listening) return;
    ears.listening = false;
    ears.on.end();
  },
  abort: () => {
    if (!ears.listening) return;
    ears.listening = false;
    ears.on.error?.({ error: 'aborted', message: '' });
    ears.on.end();
  },
};
