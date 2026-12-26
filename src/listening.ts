import { ExpoSpeechRecognitionModule as Ears } from 'expo-speech-recognition';
import { useSyncExternalStore } from 'react';
import { obey } from './commands';
import { hints, understandAny, type Command } from './lib/commands';
import { duck } from './music';
import { phone } from './platform/phone';
import { speak } from './voice';

/**
 * Listens for one command after a press on the button, using the phone's own speech recognition.
 * It never listens by itself: that would cost battery and send sound to the recogniser all the time.
 */
export type Listening = {
  status: 'idle' | 'listening' | 'thinking';
  /** What was heard so far, or last time */
  heard: string;
  command: Command | null;
  reply: string | null;
  repliedAt: number;
};

let state: Listening = { status: 'idle', heard: '', command: null, reply: null, repliedAt: 0 };
let answered = false;
const listeners = new Set<() => void>();

function set(change: Partial<Listening>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

export const useListening = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getListening, getListening);
export const getListening = () => state;

/** Asks for the microphone if needed. */
export const allowListening = async () => (await Ears.requestPermissionsAsync()).granted;

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The app isn’t allowed to use the microphone. Turn it on in the app’s settings.',
  'service-not-allowed': 'This phone has no speech recognition switched on. Installing or enabling the Google app usually fixes it.',
  'language-not-supported': 'English speech isn’t available on this phone yet. Download it below.',
  network: 'Speech recognition needs internet until the offline language is downloaded.',
  'no-speech': 'I didn’t hear anything.',
  'audio-capture': 'The microphone is being used by something else.',
  busy: 'Speech recognition is busy. Try again in a moment.',
};

let connected = false;
function connect() {
  if (connected) return;
  connected = true;
  Ears.addListener('result', ({ isFinal, results }) => {
    const guesses = results.map((r) => r.transcript).filter(Boolean);
    if (guesses.length === 0) return;
    set({ heard: guesses[0] });
    if (isFinal) answer(guesses);
  });
  Ears.addListener('error', ({ error, message }) => {
    if (error === 'aborted') return;
    finish(null, PROBLEMS[error] ?? `Speech recognition stopped: ${message}`);
  });
  Ears.addListener('nomatch', () => finish(null, 'I didn’t catch that.'));
  Ears.addListener('end', () => {
    duck(false, 'ears');
    if (!answered) finish(null, 'I didn’t catch that.');
    set({ status: 'idle' });
  });
}

function finish(command: Command | null, reply: string | null) {
  if (answered) return;
  answered = true;
  set({ status: 'idle', command, reply, repliedAt: Date.now() });
  if (reply) speak(reply);
}

async function answer(guesses: string[]) {
  if (answered) return;
  answered = true;
  duck(false, 'ears');
  const understood = understandAny(guesses);
  if (!understood) {
    answered = false;
    return finish(null, 'I don’t know that one.');
  }
  set({ status: 'thinking', heard: understood.heard, command: understood.command, reply: null });
  const reply = await obey(understood.command);
  set({ status: 'idle', reply, repliedAt: Date.now() });
}

export async function listen() {
  if (state.status !== 'idle') {
    answered = true;
    Ears.abort();
    set({ status: 'idle' });
    duck(false, 'ears');
    return;
  }
  connect();
  answered = false;
  set({ status: 'listening', heard: '', command: null, reply: null });
  try {
    if (!Ears.isRecognitionAvailable()) return finish(null, PROBLEMS['service-not-allowed']);
    if (!(await allowListening())) return finish(null, PROBLEMS['not-allowed']);
    // Otherwise it hears the app's own voice.
    phone.stopSpeaking();
    duck(true, 'ears');
    Ears.start({ lang: 'en-US', interimResults: true, maxAlternatives: 5, contextualStrings: hints });
  } catch (e) {
    duck(false, 'ears');
    finish(null, e instanceof Error ? e.message : String(e));
  }
}

/** What this phone can do, for the test screen. */
export function speechSupport() {
  try {
    if (!Ears.isRecognitionAvailable()) return 'none' as const;
    return Ears.supportsOnDeviceRecognition() ? ('offline' as const) : ('online' as const);
  } catch {
    return 'none' as const;
  }
}

/** Opens Android's own download of English speech, so commands work without internet. */
export async function downloadSpeech() {
  await Ears.androidTriggerOfflineModelDownload({ locale: 'en-US' });
}
