import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gestureReader, normal, readMap, type Gesture } from '../src/lib/gestures';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(used: Gesture[]) {
  const done: string[] = [];
  const read = gestureReader({
    used: (b) => (b === 'next' ? used : ['once']),
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    onGesture: (b, g) => done.push(`${b} ${g}`),
  });
  return { done, read };
}
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

it('doesn’t wait when a button only has one job', async () => {
  const { done, read } = setup(['once']);
  read('next');
  read('next');
  expect(done).toEqual(['next once', 'next once']);
});

it('tells one, two and three presses apart', async () => {
  const { done, read } = setup(['once', 'twice', 'three']);
  read('next');
  await pass(1000);
  read('next');
  await pass(300);
  read('next');
  await pass(1000);
  for (let i = 0; i < 3; i++) {
    read('next');
    await pass(300);
  }
  expect(done).toEqual(['next once', 'next twice', 'next three']);
  await pass(1000);
  expect(done).toHaveLength(3);
});

it('gives a hold time to show itself', async () => {
  const { done, read } = setup(['once', 'hold']);
  read('next');
  await pass(600);
  expect(done).toEqual([]);
  read('next', true);
  expect(done).toEqual(['next hold']);
  await pass(1000);
  read('next');
  await pass(1000);
  expect(done).toEqual(['next hold', 'next once']);
});

it('finishes one button when another is pressed', async () => {
  const { done, read } = setup(['once', 'twice']);
  read('next');
  read('previous');
  await pass(1000);
  expect(done).toEqual(['next once', 'previous once']);
});

it('reads what was saved, now and in 0.8', () => {
  expect(readMap(null, null)).toEqual(normal);
  expect(readMap(null, 'off')).toEqual(normal);
  expect(readMap(null, 'previous')).toEqual({ ...normal, 'previous.once': 'speak' });
  expect(readMap('{"next.twice":"speak"}', 'previous')).toEqual({ ...normal, 'next.twice': 'speak' });
});
