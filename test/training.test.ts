import { expect, it } from 'vitest';
import { block, dayFrom, estimate, formOverTime, goalStreak, outlook, predict, remarks, type RunFacts } from '../src/lib/training';

const DAY = 86_400_000;
const NOW = new Date(2026, 11, 26, 18).getTime();
const run = (daysAgo: number, km: number, pace: number, steps: number | null = null): RunFacts => ({
  startedAt: NOW - daysAgo * DAY, distanceM: km * 1000, movingMs: km * pace * 1000, steps,
});

it('estimates a time over another distance', () => {
  // Riegel's own example: 5 km in 20:00 gives about 41:42 over 10 km.
  expect(predict({ distance: 5000, ms: 1_200_000 }, 10_000) / 1000).toBeCloseTo(2502, 0);
  const runs = [run(3, 5, 360), run(10, 5, 330), run(60, 5, 300), run(1, 1, 240)];
  // The fast one is too old and the very short one doesn't count.
  expect(estimate(runs, [], 5000, NOW - 42 * DAY, NOW)! / 1000).toBeCloseTo(1650, 0);
  expect(estimate([], [], 5000, 0, NOW)).toBeNull();
});

it('shows form getting better', () => {
  const runs = Array.from({ length: 12 }, (_, i) => run(i * 7 + 1, 5, 330 + i * 3));
  const form = formOverTime(runs, [], 5000, NOW);
  expect(form).toHaveLength(12);
  expect(form[11].ms!).toBeLessThan(form[5].ms!);
  const o = outlook({ distance: 5000, ms: 26 * 60_000, day: dayFrom(NOW, 28) }, runs, [], NOW);
  expect(o.now! / 1000).toBeCloseTo(1650, 0);
  expect(o.gap!).toBeCloseTo(1 - 1560 / 1650, 3);
  expect(o.gained!).toBeGreaterThan(0.03);
  expect(o.days).toBe(28);
});

it('compares four weeks with the four before, and only says what is there', () => {
  const runs = [run(2, 6, 330, 5400), run(9, 6, 330), run(16, 8, 330), run(30, 5, 345), run(37, 5, 345), run(44, 5, 345)];
  expect(block(runs, NOW)).toMatchObject({ runs: 3, km: 20, longestKm: 8 });
  expect(Math.round(block(runs, NOW).cadence!)).toBe(164);
  const said = remarks(runs, NOW).join(' ');
  expect(said).toContain('33% further');
  expect(said).toContain('15 seconds per kilometre faster');
  expect(said).toContain('from 5.0 to 8.0 km');
  expect(remarks([], NOW)).toEqual([]);
  expect(remarks([run(20, 5, 330)], NOW)[0]).toContain('20 days ago');
  expect(remarks([run(1, 20, 330), run(9, 10, 330), run(16, 10, 330), run(23, 10, 330)], NOW)[0]).toContain('more than your average');
});

it('counts weeks in a row that reached the goals', () => {
  // 26 December 2026 is a Saturday.
  const weeks = [1, 8, 15, 29].flatMap((d) => [run(d, 5, 330), run(d + 2, 6, 330)]);
  expect(goalStreak(weeks, NOW, 10, 2)).toBe(3);
  expect(goalStreak(weeks, NOW, 12, 2)).toBe(0);
  // This week isn't over yet, so it doesn't break anything.
  expect(goalStreak(weeks.slice(2), NOW, 10, 2)).toBe(2);
});
