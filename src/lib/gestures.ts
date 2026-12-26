/** What you can do with a headphone button, and what the app can do in return. */
export type HeadsetButton = 'playPause' | 'next' | 'previous';
export type Gesture = 'once' | 'twice' | 'three' | 'hold';
export type HeadsetAction = 'none' | 'speak' | 'playPause' | 'next' | 'previous' | 'talk';
export type Slot = `${HeadsetButton}.${Gesture}`;

/**
 * One action per press. Speech is an action like any other, so a press can never both control the music and
 * start a voice command.
 */
export type HeadsetMap = Record<Slot, HeadsetAction>;

export const buttons: { id: HeadsetButton; name: string }[] = [
  { id: 'playPause', name: 'Play/pause button' },
  { id: 'next', name: 'Next button' },
  { id: 'previous', name: 'Previous button' },
];
export const gestures: { id: Gesture; name: string }[] = [
  { id: 'once', name: 'Press once' },
  { id: 'twice', name: 'Press twice' },
  { id: 'three', name: 'Press three times' },
  { id: 'hold', name: 'Hold' },
];
export const actions: { id: HeadsetAction; name: string }[] = [
  { id: 'none', name: 'Nothing' },
  { id: 'speak', name: 'Voice command' },
  { id: 'playPause', name: 'Play or pause' },
  { id: 'next', name: 'Next song' },
  { id: 'previous', name: 'Previous song' },
  { id: 'talk', name: 'Music almost off, or back' },
];

const none = Object.fromEntries(buttons.flatMap((b) => gestures.map((g) => [`${b.id}.${g.id}`, 'none']))) as HeadsetMap;
export const normal: HeadsetMap = { ...none, 'playPause.once': 'playPause', 'next.once': 'next', 'previous.once': 'previous' };

export const isNormal = (map: HeadsetMap) => (Object.keys(normal) as Slot[]).every((s) => map[s] === normal[s]);
export const uses = (map: HeadsetMap, action: HeadsetAction) => Object.values(map).includes(action);

/** Reads what was saved. Version 0.8 only had one button for speech. */
export function readMap(saved: string | null, old: string | null): HeadsetMap {
  if (saved) return { ...normal, ...JSON.parse(saved) };
  return old && old !== 'off' ? { ...normal, [`${old}.once`]: 'speak' } : normal;
}

/** Longest pause between two presses that belong together, and how long to wait for a hold (milliseconds). */
const BETWEEN_MS = 450;
const HOLD_MS = 750;

/**
 * Turns presses into gestures. It only waits when it has to: if a button does nothing special when pressed
 * twice, three times or held, one press counts at once.
 */
export function gestureReader(options: {
  /** Which gestures of this button do something */
  used: (button: HeadsetButton) => Gesture[];
  wait: (ms: number) => Promise<void>;
  onGesture: (button: HeadsetButton, gesture: Gesture) => void;
}) {
  const names: Gesture[] = ['once', 'twice', 'three'];
  let button: HeadsetButton | null = null;
  let count = 0;
  let turn = 0;
  const finish = (gesture: Gesture) => {
    const b = button!;
    button = null;
    count = 0;
    turn++;
    options.onGesture(b, gesture);
  };
  return async (pressed: HeadsetButton, hold = false) => {
    if (hold) {
      // Headphones that send "hold" on its own never sent the first press.
      if (button && button !== pressed) finish(names[count - 1]);
      button = pressed;
      return finish('hold');
    }
    if (button && button !== pressed) finish(names[count - 1]);
    button = pressed;
    count++;
    const mine = ++turn;
    const used = options.used(pressed);
    const most = used.includes('three') ? 3 : used.includes('twice') ? 2 : 1;
    const holding = count === 1 && used.includes('hold');
    if (count >= most && !holding) return finish(names[count - 1]);
    await options.wait(holding ? HOLD_MS : BETWEEN_MS);
    if (turn === mine) finish(names[count - 1]);
  };
}
