import { describe, expect, it } from 'vitest';
import { formatDistance, formatDuration, formatPace } from '../src/lib/format';
import { RunTracker } from '../src/lib/tracker';
import type { GpsPoint } from '../src/lib/types';
import { cityRun, simulate, T0 } from './simulate';

const run = (points: GpsPoint[]) => RunTracker.rebuild([{ type: 'start', t: T0 }], points);
const seeds = Array.from({ length: 12 }, (_, i) => i + 1);

describe('distance', () => {
  for (const [name, options] of Object.entries({
    'good GPS': { drift: 3 },
    'average GPS': { drift: 5 },
    'poor GPS': { drift: 9, jitter: 2 },
    'no speed from the chip': { drift: 4, chip: false },
  })) {
    it(`is close to the truth with ${name}`, () => {
      const errors = seeds.map((seed) => {
        const { points, trueM } = simulate(cityRun, { ...options, seed });
        return ((run(points).distanceM - trueM) / trueM) * 100;
      });
      const mean = errors.reduce((a, b) => a + b) / errors.length;
      const worst = Math.max(...errors.map(Math.abs));
      console.log(`${name}: mean ${mean.toFixed(2)} %, worst ${worst.toFixed(2)} %`);
      expect(Math.abs(mean)).toBeLessThan(options.drift > 6 || 'chip' in options ? 4 : 1.5);
      expect(worst).toBeLessThan(6);
    });
  }

  it('hardly grows while standing at a red light', () => {
    for (const seed of seeds) {
      const { points } = simulate([{ seconds: 120, speed: 0 }], { drift: 5, seed });
      expect(run(points).distanceM).toBeLessThan(15);
    }
  });

  it('ignores single jumps and inaccurate points', () => {
    const { points, trueM } = simulate([{ seconds: 600, speed: 3 }], { drift: 2 });
    points[200] = { ...points[200], lat: points[200].lat + 0.003 };
    points[400] = { ...points[400], lat: points[400].lat + 0.01, acc: 200 };
    expect(Math.abs(run(points).distanceM - trueM) / trueM).toBeLessThan(0.02);
  });

  it('bridges a tunnel with a straight line and reports the gap', () => {
    const { points, trueM } = simulate([{ seconds: 600, speed: 3 }], { drift: 2 });
    const tracker = run(points.filter((_, i) => i < 200 || i > 290));
    expect(Math.abs(tracker.distanceM - trueM) / trueM).toBeLessThan(0.03);
    expect(tracker.longestGapMs).toBe(92_000);
  });
});

describe('pausing', () => {
  it('leaves out distance and time during a pause', () => {
    const { points } = simulate([{ seconds: 300, speed: 3 }], { drift: 2 });
    const tracker = RunTracker.rebuild(
      [
        { type: 'start', t: T0 },
        { type: 'pause', t: T0 + 100_000 },
        { type: 'resume', t: T0 + 200_000 },
        { type: 'finish', t: T0 + 300_000 },
      ],
      points,
    );
    expect(tracker.movingMs(T0 + 999_000)).toBe(200_000);
    expect(Math.abs(tracker.distanceM - 600)).toBeLessThan(25);
  });

  it('gives the same result live as when rebuilt from saved data', () => {
    const { points } = simulate([{ seconds: 300, speed: 3 }], {});
    const live = new RunTracker();
    live.addEvent({ type: 'start', t: T0 });
    points.slice(0, 100).forEach((p) => live.addPoint(p));
    live.addEvent({ type: 'pause', t: T0 + 100_000 });
    points.slice(100, 150).forEach((p) => live.addPoint(p));
    live.addEvent({ type: 'resume', t: T0 + 150_000 });
    points.slice(150).forEach((p) => live.addPoint(p));
    const rebuilt = RunTracker.rebuild(
      [
        { type: 'start', t: T0 },
        { type: 'pause', t: T0 + 100_000 },
        { type: 'resume', t: T0 + 150_000 },
      ],
      points,
    );
    expect(live.distanceM).toBeCloseTo(rebuilt.distanceM, 6);
  });
});

it('shows current pace while running and nothing while standing', () => {
  const { points, end } = simulate([{ seconds: 60, speed: 3 }, { seconds: 40, speed: 0 }]);
  const tracker = new RunTracker();
  tracker.addEvent({ type: 'start', t: T0 });
  points.slice(0, 60).forEach((p) => tracker.addPoint(p));
  expect(tracker.currentSpeed(T0 + 60_000)).toBeGreaterThan(2.7);
  expect(tracker.currentSpeed(T0 + 60_000)).toBeLessThan(3.3);
  points.slice(60).forEach((p) => tracker.addPoint(p));
  expect(tracker.currentSpeed(end)).toBeNull();
});

it('formats numbers the way runners read them', () => {
  expect(formatDistance(4999)).toBe('4.99');
  expect(formatDuration(59_999)).toBe('0:59');
  expect(formatDuration(3_725_000)).toBe('1:02:05');
  expect(formatPace(1000 / 330)).toBe('5:30');
  expect(formatPace(1000 / 359.7)).toBe('6:00');
  expect(formatPace(null)).toBe('–:––');
});
