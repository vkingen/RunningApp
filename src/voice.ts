import * as Speech from 'expo-speech';
import { isOn } from './db';
import { splits } from './lib/analysis';
import { spokenDuration } from './lib/format';
import type { RunTracker } from './lib/tracker';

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

export function speak(text: string) {
  Speech.speak(text, { language: 'en' });
}
