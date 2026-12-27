import { ExpoSpeechRecognitionModule as Ears } from 'expo-speech-recognition';
import { useSyncExternalStore } from 'react';
import { obey } from './commands';
import { isOn, listPlaylists } from './db';
import { hints, understandAny, type Command } from './lib/commands';
import { duck } from './music';
import { audio, phone } from './platform/phone';
import { speak } from './voice';

/**
 * Listens for commands after a press on a button, using the phone's own speech recognition. It never starts
 * by itself: that would cost battery and send sound to the recogniser all the time.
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

/**
 * Asks for the microphone if needed. Looking first matters: Android holds back the answer to a question until
 * the screen is on, even when the microphone was allowed long ago.
 */
export const allowListening = async () => (await Ears.getPermissionsAsync()).granted || (await Ears.requestPermissionsAsync()).granted;

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'The app isn’t allowed to use the microphone. Turn it on in the app’s settings.',
  'service-not-allowed': 'This phone has no speech recognition switched on. Installing or enabling the Google app usually fixes it.',
  'language-not-supported': 'English speech isn’t available on this phone yet. Download it below.',
  network: 'Speech recognition needs internet until the offline language is downloaded.',
  'no-speech': 'I didn’t hear anything.',
  'audio-capture': 'The microphone is being used by something else.',
  busy: 'Speech recognition is busy. Try again in a moment.',
};

/** How long it keeps listening after the last thing you said to it (milliseconds). */
const QUIET_MS = 8000;

/** One press. It ends with "stop listening", another press, or eight quiet seconds. */
type Session = { until: number; first: boolean; tries: number };
let session: Session | null = null;
/** The phone's recogniser is on. It stops by itself after every sentence, and has to be started again. */
let earsOpen = false;
let understood = false;
let problem: string | null = null;

let connected = false;
function connect() {
  if (connected) return;
  connected = true;
  Ears.addListener('result', ({ isFinal, results }) => {
    const guesses = results.map((r) => r.transcript).filter(Boolean);
    if (!session || guesses.length === 0) return;
    set({ heard: guesses[0] });
    if (isFinal && !understood) answer(session, guesses);
  });
  Ears.addListener('error', ({ error, message }) => {
    if (error === 'aborted') return;
    problem = error;
    if (!PROBLEMS[error]) PROBLEMS[error] = `Speech recognition stopped: ${message}`;
  });
  Ears.addListener('end', () => {
    earsOpen = false;
    if (session && !understood) again(session);
  });
}

/** Nothing useful was heard. Try again while there is time left. */
async function again(mine: Session) {
  const silence = problem === null || problem === 'no-speech' || problem === 'busy';
  if (!silence) return close(PROBLEMS[problem!]);
  if (Date.now() >= mine.until || ++mine.tries > 12) {
    // After the first press you want to know that nothing came through. Later on it just ends.
    return close(mine.first ? (PROBLEMS[problem ?? ''] ?? 'I didn’t catch that.') : null);
  }
  await phone.wait(250);
  if (session === mine) hear(mine);
}

function hear(mine: Session) {
  if (earsOpen) return;
  understood = false;
  problem = null;
  earsOpen = true;
  set({ status: 'listening' });
  const names = listPlaylists().map((p) => p.name);
  Ears.start({ lang: 'en-US', interimResults: true, maxAlternatives: 5, contextualStrings: [...hints, ...names] });
  watch(mine);
}

/** Ends the session on time, also when the recogniser would go on waiting. The phone does the timing: with the screen off, the app's own timers can stop. */
async function watch(mine: Session) {
  const until = mine.until;
  await phone.wait(Math.max(0, until - Date.now()) + 50);
  if (session !== mine || mine.until !== until || state.status !== 'listening') return;
  // Halfway through a sentence: let it finish.
  if (state.heard && !understood) return;
  close(mine.first ? PROBLEMS['no-speech'] : null);
}

async function answer(mine: Session, guesses: string[]) {
  const found = understandAny(guesses);
  if (!found) {
    // Later on it may well be you talking to someone, or a song.
    if (!mine.first) return set({ heard: '' });
    understood = true;
    set({ command: null, reply: 'I don’t know that one.', repliedAt: Date.now(), status: 'thinking' });
    await speak('I don’t know that one.');
  } else {
    understood = true;
    set({ status: 'thinking', heard: found.heard, command: found.command, reply: null });
    const { reply, said } = await obey(found.command, found.heard);
    set({ reply, repliedAt: Date.now() });
    if (session !== mine) return;
    if (found.command === 'stopListening') return close(null);
    // Not before the voice is done, or it would hear itself.
    await said;
  }
  if (session !== mine) return;
  if (!isOn('keepListening')) return close(null);
  mine.first = false;
  mine.tries = 0;
  mine.until = Date.now() + QUIET_MS;
  set({ heard: '', status: 'listening' });
  while (earsOpen && session === mine) await phone.wait(100);
  if (session === mine) hear(mine);
}

function close(reply: string | null) {
  const long = session && !session.first;
  session = null;
  if (earsOpen) Ears.abort();
  earsOpen = false;
  audio.setListening(false);
  duck(false, 'ears');
  set({ status: 'idle', ...(reply ? { command: null, reply, repliedAt: Date.now() } : {}) });
  if (reply) speak(reply);
  // Two low notes: it has stopped listening.
  else if (long) phone.beep(false);
}

/** Ends it without a word, as if it was never started. False when you already said something. */
export function takeBack() {
  if (!session || !session.first || state.heard) return false;
  close(null);
  return true;
}

export async function listen() {
  if (session) return close(null);
  connect();
  const mine: Session = { until: Date.now() + QUIET_MS, first: true, tries: 0 };
  session = mine;
  set({ status: 'listening', heard: '', command: null, reply: null });
  try {
    if (!Ears.isRecognitionAvailable()) return close(PROBLEMS['service-not-allowed']);
    if (!(await allowListening())) return close(PROBLEMS['not-allowed']);
    if (session !== mine) return;
    mine.until = Date.now() + QUIET_MS;
    // Otherwise it hears the app's own voice.
    phone.stopSpeaking();
    duck(true, 'ears');
    // Android would pause the music for the recogniser.
    audio.setListening(true);
    hear(mine);
  } catch (e) {
    close(e instanceof Error ? e.message : String(e));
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
