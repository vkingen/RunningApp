/** What happened when you gave a voice command with the screen off. Shown on the voice page, because you can't look at that moment. */
export type Way = 'onPhone' | 'recorded' | 'normal';
export type Attempt = { way: Way; problem: string | null; /** Loudest sound, about -2 for silence and 10 for speech close by. Null when the phone didn't say */ loudest: number | null };
export type VoiceTry = { t: number; microphone: string; attempts: Attempt[]; heard: string; understood: boolean };

/** The ways to listen, best first. With the screen off some phones only allow one of them. */
export function waysToListen({ screenOn, canRecord, onPhone, note }: { screenOn: boolean; canRecord: boolean; onPhone: boolean; note: boolean }): Way[] {
  if (screenOn && !note) return ['normal'];
  const recorded: Way[] = canRecord ? ['recorded'] : [];
  return screenOn ? [...recorded, 'normal'] : [...(onPhone && canRecord ? (['onPhone'] as Way[]) : []), ...recorded, 'normal'];
}

/** The most likely reason, in plain words. */
export function explain({ microphone, attempts, heard, understood }: VoiceTry): string {
  if (understood) return `It worked. It heard “${heard}”.`;
  if (heard) return `It heard “${heard}”, but that isn’t a command it knows.`;
  if (microphone.startsWith('refused')) return 'Android didn’t let the app keep the microphone. Open the app before you start your run, and check the phone settings below.';
  if (microphone === 'off') return 'The microphone wasn’t kept ready. Choose a headphone button above, and allow the microphone.';
  const problems = attempts.map((a) => a.problem);
  if (problems.includes('network')) return 'Speech recognition had no internet. Phones often cut that off with the screen off. Download English below, so it works without.';
  const levels = attempts.map((a) => a.loudest).filter((l): l is number => l !== null);
  if (levels.length && Math.max(...levels) < 0) return 'The microphone gave only silence. The phone is blocking it with the screen off. Check the phone settings below.';
  if (levels.length) return 'There was sound, but no words were recognised. Speak right after the tone, a bit louder.';
  const other = problems.find((p) => p && p !== 'no-speech');
  return other ? `The phone’s speech service stopped (${other}). Check the phone settings below.` : 'The speech service gave no answer. Check the phone settings below, also for the Google app.';
}
