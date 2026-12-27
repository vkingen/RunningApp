import { getSetting, isOn } from './db';
import { splits } from './lib/analysis';
import { spokenDuration } from './lib/format';
import type { RunTracker } from './lib/tracker';
import { duck } from './music';
import { phone } from './platform/phone';

/** What the voice says after each kilometre. */
export function kilometreMessage(tracker: RunTracker, km: number) {
  const split = splits(tracker.path)[km - 1];
  const total = tracker.path.find((p) => p.d >= km * 1000)?.moving ?? 0;
  return (
    `${km} kilometre${km === 1 ? '' : 's'}. Time, ${spokenDuration(total)}.` +
    (km > 1 && split ? ` Last kilometre, ${spokenDuration(split.ms)}.` : '')
  );
}

export function speakKilometre(tracker: RunTracker, km: number) {
  if (isOn('voice')) speak(kilometreMessage(tracker, km));
}

const PAN = { both: 0, left: -1, right: 1 };
let speaking = 0;

/** Cuts it off, and anything waiting to be said. */
export const stopSpeaking = () => phone.stopSpeaking();

/** Says it in the ear chosen in Settings, after anything already being said. */
export async function speak(text: string) {
  speaking++;
  duck(true);
  try {
    await phone.speak(text, PAN[(getSetting('ear') as keyof typeof PAN) ?? 'both'] ?? 0);
  } catch {
    // A phone without a working voice shouldn't stop the run.
  }
  if (--speaking === 0) duck(false);
}
