import { ExpoSpeechRecognitionModule as Ears } from 'expo-speech-recognition';
import { useSyncExternalStore } from 'react';
import { obey, readBack } from './commands';
import { getSetting, isOn, listPlaylists, setSetting } from './db';
import { hints, noteText, understandAny, type Command } from './lib/commands';
import { waysToListen, type VoiceTry, type Way } from './lib/voiceLog';
import { duck } from './music';
import { keepNote } from './notes';
import { audio, phone } from './platform/phone';
import { deleteRecordings, recordingsFolder } from './platform/recordings';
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
/** A note ends after this much silence. Longer than for a command, so you can think. */
const NOTE_QUIET_MS = 4000;
const NOTE_MOST_MS = 3 * 60_000;

/** One press. It ends with "stop listening", another press, or eight quiet seconds. */
type Session = {
  until: number;
  first: boolean;
  tries: number;
  ways: Way[];
  /** Which of the ways is being used */
  way: number;
  /** While you say a note: the words and recordings so far */
  note: { words: string[]; unfinished: string; audio: string[]; since: number; done: boolean } | null;
  /** Only with the screen off */
  log: VoiceTry | null;
};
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
    if (session.note) return heardNote(session.note, guesses[0], isFinal, session);
    set({ heard: guesses[0] });
    if (isFinal && !understood) answer(session, guesses);
  });
  Ears.addListener('error', ({ error, message }) => {
    if (error === 'aborted') return;
    problem = error;
    const now = attempt();
    if (now) now.problem = error;
    if (!PROBLEMS[error]) PROBLEMS[error] = `Speech recognition stopped: ${message}`;
  });
  Ears.addListener('end', () => {
    earsOpen = false;
    if (session?.note) return void moreOfNote(session);
    if (session && !understood) again(session);
  });
  Ears.addListener('audioend', ({ uri }) => {
    if (!uri) return;
    if (session?.note) session.note.audio.push(uri);
    // The sound of a command is of no use to anyone.
    else deleteRecordings([uri]);
  });
  Ears.addListener('volumechange', ({ value }) => {
    const now = attempt();
    if (now) now.loudest = Math.max(now.loudest ?? -9, value);
  });
}

const attempt = () => session?.log?.attempts[session.log.attempts.length - 1];

/** The last tries with the screen off, newest first. */
export function voiceTries(): VoiceTry[] {
  try {
    return JSON.parse(getSetting('voiceLog') ?? '[]');
  } catch {
    return [];
  }
}

function saveTry({ log }: Session) {
  if (log) setSetting('voiceLog', JSON.stringify([log, ...voiceTries().filter((x) => x.t !== log.t)].slice(0, 5)));
}

/** Whether speech can be recognised on the phone itself, per language. Asked once, because it takes a moment. */
let onPhone: string[] = [];
export async function lookForOfflineSpeech() {
  try {
    onPhone = (await Ears.getSupportedLocales({})).installedLocales;
  } catch {
    // Older phones can't say.
  }
  return onPhone;
}
const canRecord = () => {
  try {
    return Ears.supportsRecording() && recordingsFolder() !== null;
  } catch {
    return false;
  }
};
export const noteLanguage = () => (getSetting('noteLanguage') === 'da' ? 'da-DK' : 'en-US');

function chooseWays(mine: Session) {
  const language = mine.note ? noteLanguage() : 'en-US';
  mine.ways = waysToListen({ screenOn: phone.voiceState().screenOn, canRecord: canRecord(), onPhone: onPhone.includes(language), note: mine.note !== null });
  mine.way = 0;
}

/** Nothing useful was heard. Try again while there is time left. */
async function again(mine: Session) {
  const silence = problem === null || problem === 'no-speech' || problem === 'busy';
  const last = mine.way >= mine.ways.length - 1;
  if (!silence && last) return close(PROBLEMS[problem!]);
  // Silence can also be a phone that blocks this way of listening, so try the ways in turn.
  mine.way = (mine.way + 1) % mine.ways.length;
  if ((silence && Date.now() >= mine.until) || ++mine.tries > 12) {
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
  const names = mine.note ? [] : [...hints, ...listPlaylists().map((p) => p.name)];
  const way = mine.ways[mine.way];
  mine.log?.attempts.push({ way, problem: null, loudest: null });
  Ears.start({
    lang: mine.note ? noteLanguage() : 'en-US',
    interimResults: true,
    maxAlternatives: 5,
    contextualStrings: names,
    volumeChangeEventOptions: { enabled: mine.log !== null, intervalMillis: 300 },
    // The app records by itself and hands the sound over. The speech service then doesn't need the microphone,
    // which phones often take away from it with the screen off.
    ...(way !== 'normal' && {
      recordingOptions: { persist: true, outputDirectory: recordingsFolder()!, outputFileName: `${mine.note ? 'note' : 'command'}-${Date.now()}.wav` },
      requiresOnDeviceRecognition: way === 'onPhone',
    }),
  });
  if (!mine.note) watch(mine);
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
    finishHearing(mine, guesses[0], false);
    set({ command: null, reply: 'I don’t know that one.', repliedAt: Date.now(), status: 'thinking' });
    await speak('I don’t know that one.');
  } else {
    understood = true;
    finishHearing(mine, found.heard, true);
    set({ status: 'thinking', heard: found.heard, command: found.command, reply: null });
    if (found.command === 'note' && !noteText(found.heard)) return takeNote(mine);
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

/** Recording by ourselves goes on after a sentence, so it has to be told to stop. */
function finishHearing(mine: Session, heard: string, known: boolean) {
  if (mine.ways[mine.way] !== 'normal' && earsOpen) Ears.abort();
  if (mine.log && mine.first) Object.assign(mine.log, { heard, understood: known });
  saveTry(mine);
}

// Notes

async function takeNote(mine: Session) {
  await speak('Go ahead.');
  while (earsOpen && session === mine) await phone.wait(100);
  if (session !== mine) return;
  mine.note = { words: [], unfinished: '', audio: [], since: Date.now(), done: false };
  mine.tries = 0;
  mine.until = Date.now() + QUIET_MS;
  chooseWays(mine);
  set({ heard: '' });
  phone.beep(true);
  hear(mine);
  // The phone does the timing here too.
  while (session === mine && !mine.note.done) {
    await phone.wait(250);
    if (Date.now() < mine.until && Date.now() - mine.note.since < NOTE_MOST_MS) continue;
    endNote(mine);
  }
}

function heardNote(note: NonNullable<Session['note']>, text: string, final: boolean, mine: Session) {
  mine.until = Date.now() + NOTE_QUIET_MS;
  mine.tries = 0;
  if (final) note.words.push(text);
  note.unfinished = final ? '' : text;
  set({ heard: [...note.words, note.unfinished].filter(Boolean).join(' ') });
}

/** The recogniser stopped after a sentence. Go on until you're really quiet. */
async function moreOfNote(mine: Session) {
  const note = mine.note!;
  if (note.unfinished) note.words.push(note.unfinished);
  note.unfinished = '';
  if (note.done) return;
  const silence = problem === null || problem === 'no-speech';
  if (!silence && mine.way < mine.ways.length - 1) mine.way++;
  else if (++mine.tries > 6) return void endNote(mine);
  await phone.wait(100);
  if (session === mine && !note.done) hear(mine);
}

/** Saves what there is. Also without words, as long as there is a recording to listen to. */
async function endNote(mine: Session) {
  const note = mine.note!;
  if (note.done) return;
  note.done = true;
  set({ status: 'thinking' });
  // Gives the last sentence and its recording, if there is one.
  if (earsOpen) Ears.stop();
  for (let i = 0; i < 12 && earsOpen; i++) await phone.wait(250);
  if (earsOpen) Ears.abort();
  await phone.wait(100);
  if (session !== mine) return;
  if (note.unfinished) note.words.push(note.unfinished);
  const said = note.words.join(' ').replace(/[\s,.]*\b(?:stop|end|save) (?:the )?note\W*$/i, '').trim();
  const text = said && said[0].toUpperCase() + said.slice(1);
  const cancelled = /^(?:cancel|never ?mind|forget it)(?: (?:the |that )?note)?\W*$/i.test(text);
  if (cancelled || (!text && !(note.audio.length && note.words.length === 0 && problem && problem !== 'no-speech'))) {
    deleteRecordings(note.audio);
    return close(cancelled ? 'Note cancelled.' : 'I didn’t hear a note.');
  }
  keepNote('note', text, note.audio);
  // The English voice can't read Danish.
  close(!text ? 'I saved the recording, but couldn’t write it down.' : noteLanguage() === 'en-US' ? readBack(text) : 'Noted.');
}

function close(reply: string | null) {
  if (session) saveTry(session);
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

/** Straight to dictating, for the button on the Notes page. */
export async function listenToNote() {
  if (session) return listen();
  await listen('note');
}

export async function listen(what: 'command' | 'note' = 'command') {
  // During a note, a press means that you're done.
  if (session?.note) return void endNote(session);
  if (session) return close(null);
  connect();
  const { screenOn, microphone } = phone.voiceState();
  const mine: Session = {
    until: Date.now() + QUIET_MS, first: true, tries: 0, ways: ['normal'], way: 0, note: null,
    log: screenOn ? null : { t: Date.now(), microphone, attempts: [], heard: '', understood: false },
  };
  session = mine;
  set({ status: 'listening', heard: '', command: null, reply: null });
  try {
    if (!Ears.isRecognitionAvailable()) return close(PROBLEMS['service-not-allowed']);
    if (!(await allowListening())) return close(PROBLEMS['not-allowed']);
    if (session !== mine) return;
    mine.until = Date.now() + QUIET_MS;
    chooseWays(mine);
    // Otherwise it hears the app's own voice.
    phone.stopSpeaking();
    duck(true, 'ears');
    // Android would pause the music for the recogniser.
    audio.setListening(true);
    if (what === 'note') await takeNote(mine);
    else hear(mine);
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
