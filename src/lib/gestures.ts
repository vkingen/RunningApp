/** What headphones can send to an app. `other` is any extra button. */
export type HeadsetButton = 'playPause' | 'next' | 'previous' | 'other';

export const buttonNames: Record<HeadsetButton, string> = {
  playPause: 'Play/pause',
  next: 'Next song',
  previous: 'Previous song',
  other: 'An extra button',
};

/** One press can arrive twice, and some headphones keep sending while you hold. Closer together than this counts as one (milliseconds). */
const SAME_PRESS_MS = 500;

/** Lets a press through, but not its echo. */
export function oncePerPress(onPress: (button: HeadsetButton) => void) {
  let last = -Infinity;
  return (button: HeadsetButton) => {
    const now = Date.now();
    const echo = now - last < SAME_PRESS_MS;
    last = now;
    if (!echo) onPress(button);
  };
}

/** Reads the chosen button. Before 0.9.5 there was a table with a job for every kind of press. */
export function readButton(saved: string | null, table: string | null, first: string | null): HeadsetButton | null {
  if (saved !== null) return saved in buttonNames ? (saved as HeadsetButton) : null;
  if (table) {
    const slot = Object.entries(JSON.parse(table) as Record<string, string>).find(([, job]) => job === 'speak');
    return slot ? readButton(slot[0].split('.')[0], null, null) : null;
  }
  return first ? readButton(first, null, null) : null;
}
