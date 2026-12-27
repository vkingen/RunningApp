/** What you can do with a headphone button, and what the app can do in return. */
/** `other` is any extra button, for headphones where it sends something. */
export type HeadsetButton = 'playPause' | 'next' | 'previous' | 'other';
export type Gesture = 'once' | 'twice' | 'three' | 'hold';
export type HeadsetAction = 'none' | 'speak' | 'playPause' | 'next' | 'previous' | 'talk';
/** "Next" and "previous" arrive as one signal, whatever you did to send it, so only play/pause can have several. */
export type Slot = `playPause.${Gesture}` | 'next.once' | 'previous.once' | 'other.once';

/**
 * One action per press. Speech is an action like any other, so a press can never both control the music and
 * start a voice command.
 */
export type HeadsetMap = Record<Slot, HeadsetAction>;

export const slots: { id: Slot; name: string }[] = [
  { id: 'playPause.once', name: 'Press once' },
  { id: 'playPause.twice', name: 'Press twice' },
  { id: 'playPause.three', name: 'Press three times' },
  { id: 'playPause.hold', name: 'Hold' },
  { id: 'next.once', name: 'Next' },
  { id: 'previous.once', name: 'Previous' },
  { id: 'other.once', name: 'Another button' },
];
export const actions: { id: HeadsetAction; name: string }[] = [
  { id: 'none', name: 'Nothing' },
  { id: 'speak', name: 'Voice command' },
  { id: 'playPause', name: 'Play or pause' },
  { id: 'next', name: 'Next song' },
  { id: 'previous', name: 'Previous song' },
  { id: 'talk', name: 'Music almost off, or back' },
];

export const normal: HeadsetMap = {
  'playPause.once': 'playPause',
  'playPause.twice': 'none',
  'playPause.three': 'none',
  'playPause.hold': 'none',
  'next.once': 'next',
  'previous.once': 'previous',
  'other.once': 'none',
};

export const isNormal = (map: HeadsetMap) => (Object.keys(normal) as Slot[]).every((s) => map[s] === normal[s]);
export const uses = (map: HeadsetMap, action: HeadsetAction) => Object.values(map).includes(action);

/** Reads what was saved. Version 0.8 only had one button for speech. */
export function readMap(saved: string | null, old: string | null): HeadsetMap {
  if (saved) {
    // 0.9 also had "next, twice" and the like. Those are left behind.
    const known = Object.entries(JSON.parse(saved)).filter(([slot]) => slot in normal);
    return { ...normal, ...Object.fromEntries(known) };
  }
  return old && old !== 'off' ? { ...normal, [`${old}.once`]: 'speak' } : normal;
}

/** How long to wait for another press until you choose, and at least for a hold (milliseconds). */
export const BETWEEN_MS = 700;
const HOLD_MS = 750;
/** A press this soon after the first can still turn "once" into "twice", if what "once" did can be taken back. */
const RESCUE_MS = 1800;

/** Some headphones keep sending while you hold for "next". That's still one "next". */
const SAME_HOLD_MS = 1500;

/**
 * Turns signals from the headphones into something in the table. It only waits when it has to: if pressing
 * play/pause twice, three times or holding does nothing, one press counts at once.
 */
export function gestureReader(options: {
  /** Which ways of pressing play/pause do something */
  used: () => Gesture[];
  /** How long to wait for another press (milliseconds) */
  between: () => number;
  wait: (ms: number) => Promise<void>;
  onSlot: (slot: Slot) => void;
  /** Takes back what a press did. False when that isn't possible. */
  undo: (slot: Slot) => boolean;
  /** Time between two presses of play/pause, also when they came too far apart */
  onGap?: (ms: number) => void;
}) {
  const names = ['once', 'twice', 'three'] as const;
  let count = 0;
  let turn = 0;
  let last = { button: '', at: 0 };
  /** The press that was already carried out, in case another one follows late. */
  let done = { count: 0, at: 0 };
  const finish = (gesture: Gesture) => {
    done = { count: gesture === 'hold' ? 0 : count, at: last.at };
    count = 0;
    turn++;
    options.onSlot(`playPause.${gesture}`);
  };
  return async (button: HeadsetButton, hold = false) => {
    if (button !== 'playPause') {
      if (count) finish(names[count - 1]);
      const again = hold && last.button === button && Date.now() - last.at < SAME_HOLD_MS;
      last = { button, at: Date.now() };
      if (!again) options.onSlot(`${button}.once`);
      return;
    }
    // Headphones that send "hold" on its own never sent the first press.
    if (hold) return finish('hold');
    const now = Date.now();
    if (last.button === button && now - last.at < 5000) options.onGap?.(now - last.at);
    last = { button, at: now };
    const used = options.used();
    const most = used.includes('three') ? 3 : used.includes('twice') ? 2 : 1;
    if (count === 0 && done.count > 0 && done.count < most && now - done.at < RESCUE_MS) {
      if (options.undo(`playPause.${names[done.count - 1]}`)) count = done.count;
    }
    done = { count: 0, at: 0 };
    count++;
    const mine = ++turn;
    const holding = count === 1 && used.includes('hold');
    if (count >= most && !holding) return finish(names[count - 1]);
    await options.wait(holding ? Math.max(HOLD_MS, options.between()) : options.between());
    if (turn === mine) finish(names[count - 1]);
  };
}
