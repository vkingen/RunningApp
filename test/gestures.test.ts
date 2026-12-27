import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gestureReader, normal, readMap, type Gesture } from '../src/lib/gestures';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(used: Gesture[], undoes = false) {
  const done: string[] = [];
  const read = gestureReader({
    used: () => used,
    between: () => 700,
    undo: () => undoes,
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    onSlot: (slot) => done.push(slot.replace('.', ' ')),
  });
  return { done, read };
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

it('doesn’t wait when a button only has one job', async () => {
  const { done, read } = setup(['once']);
  read('playPause');
  read('playPause');
  expect(done).toEqual(['playPause once', 'playPause once']);
});

it('tells one, two and three presses apart', async () => {
  const { done, read } = setup(['once', 'twice', 'three']);
  read('playPause');
  await pass(1000);
  read('playPause');
  await pass(300);
  read('playPause');
  await pass(1000);
  for (let i = 0; i < 3; i++) {
    read('playPause');
    await pass(300);
  }
  expect(done).toEqual(['playPause once', 'playPause twice', 'playPause three']);
  await pass(1000);
  expect(done).toHaveLength(3);
});

it('gives a hold time to show itself', async () => {
  const { done, read } = setup(['once', 'hold']);
  read('playPause');
  await pass(600);
  expect(done).toEqual([]);
  read('playPause', true);
  expect(done).toEqual(['playPause hold']);
  await pass(1000);
  read('playPause');
  await pass(1000);
  expect(done).toEqual(['playPause hold', 'playPause once']);
});

it('finishes one button when another is pressed', async () => {
  const { done, read } = setup(['once', 'twice']);
  read('playPause');
  read('previous');
  await pass(1000);
  expect(done).toEqual(['playPause once', 'previous once']);
});

it('reads what was saved, now and in 0.8', () => {
  expect(readMap(null, null)).toEqual(normal);
  expect(readMap(null, 'off')).toEqual(normal);
  expect(readMap(null, 'previous')).toEqual({ ...normal, 'previous.once': 'speak' });
  expect(readMap('{"playPause.twice":"speak","next.twice":"speak"}', 'previous')).toEqual({ ...normal, 'playPause.twice': 'speak' });
});

it('hears one "next" from headphones that keep sending while you hold volume up', async () => {
  const { done, read } = setup(['once', 'twice', 'three', 'hold']);
  read('next');
  await pass(500);
  read('next', true);
  expect(done).toEqual(['next once']);
  await pass(3000);
  // Others only send the kind that means "held".
  read('next', true);
  read('previous');
  expect(done).toEqual(['next once', 'next once', 'previous once']);
});

it('turns a late second press into "twice" when the first can be taken back', async () => {
  const slow = async (undoes: boolean) => {
    const { done, read } = setup(['once', 'twice'], undoes);
    read('playPause');
    await pass(1000);
    read('playPause');
    await pass(1000);
    return done;
  };
  expect(await slow(true)).toEqual(['playPause once', 'playPause twice']);
  expect(await slow(false)).toEqual(['playPause once', 'playPause once']);
});
