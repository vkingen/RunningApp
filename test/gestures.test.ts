import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withoutEnds } from '../src/lib/geo';
import { oncePerPress, readButton } from '../src/lib/gestures';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('counts a press once, also when it arrives twice or keeps coming while you hold', () => {
  const done: string[] = [];
  const press = oncePerPress((b) => done.push(b));
  press('playPause');
  press('playPause');
  vi.advanceTimersByTime(600);
  press('playPause');
  vi.advanceTimersByTime(1000);
  for (let i = 0; i < 6; i++) {
    press('next');
    vi.advanceTimersByTime(300);
  }
  expect(done).toEqual(['playPause', 'playPause', 'next']);
});

it('reads the chosen button, also from older versions', () => {
  expect(readButton(null, null, null)).toBeNull();
  expect(readButton('next', '{"playPause.once":"speak"}', null)).toBe('next');
  expect(readButton('none', '{"playPause.once":"speak"}', 'next')).toBeNull();
  expect(readButton(null, '{"playPause.once":"speak","next.once":"next"}', 'next')).toBe('playPause');
  expect(readButton(null, '{"next.once":"next"}', 'next')).toBeNull();
  expect(readButton(null, null, 'previous')).toBe('previous');
  expect(readButton(null, null, 'off')).toBeNull();
});

it('hides where a run starts and ends', () => {
  // Out and back over a kilometre, one point every 10 metres
  const out = Array.from({ length: 101 }, (_, i) => ({ lat: 55 + (i * 10) / 111_195, lon: 12 }));
  const line = [...out, ...out.slice(0, -1).reverse()];
  const shown = withoutEnds(line, 200);
  expect(Math.min(...shown.map((p) => (p.lat - 55) * 111_195))).toBeGreaterThan(195);
  expect(shown.length).toBeGreaterThan(150);
  expect(withoutEnds(out.slice(0, 40), 200)).toEqual([]);
});
