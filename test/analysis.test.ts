import { describe, expect, it } from 'vitest';
import { fastest, monthTotal, paceSeries, splits, weeklyTotals, weekStart } from '../src/lib/analysis';
import { spokenDuration } from '../src/lib/format';
import { toGpx } from '../src/lib/gpx';
import { RunTracker } from '../src/lib/tracker';
import type { PathPoint } from '../src/lib/types';
import { simulate, T0, type Leg } from './simulate';

/** A perfectly measured run: a point every 5 m. */
function path(kms: number[], pauseAfterKm?: number, pauseMs = 0): PathPoint[] {
  const result: PathPoint[] = [{ t: 0, moving: 0, d: 0, lat: 0, lon: 0, part: 0 }];
  let t = 0, moving = 0;
  kms.forEach((secs, k) => {
    for (let i = 1; i <= 200; i++) {
      t += secs * 5;
      moving += secs * 5;
      result.push({ t, moving, d: k * 1000 + i * 5, lat: 0, lon: 0, part: 0 });
    }
    if (k + 1 === pauseAfterKm) t += pauseMs;
  });
  return result;
}

describe('splits', () => {
  it('gives the time of each kilometre and the rest', () => {
    const p = path([300, 330, 290]).slice(0, 500);
    const s = splits(p);
    expect(s.map((x) => Math.round(x.ms / 1000))).toEqual([300, 330, 144]);
    expect(s[2].metres).toBe(495);
  });
  it('is empty for no run', () => expect(splits([])).toEqual([]));
  it('matches a realistic run', () => {
    const { points } = simulate([{ seconds: 400, speed: 2.5 }, { seconds: 334, speed: 3 }], { drift: 3 });
    const s = splits(RunTracker.rebuild([{ type: 'start', t: T0 }], points).path);
    expect(Math.abs(s[0].ms / 1000 - 400)).toBeLessThan(8);
    expect(Math.abs(s[1].ms / 1000 - 333)).toBeLessThan(8);
  });
});

describe('records', () => {
  it('finds the fastest stretch, also across kilometre marks', () => {
    expect(fastest(path([300, 240, 300]), 1000)).toBeCloseTo(240_000, 0);
    expect(fastest(path([300, 240, 240, 300]), 2000)).toBeCloseTo(480_000, 0);
    expect(fastest(path([300, 240]), 5000)).toBeNull();
  });
  it('counts pauses, so they can’t improve a record', () => {
    expect(fastest(path([300, 300], 1, 60_000), 2000)).toBeCloseTo(660_000, 0);
  });
});

it('draws pace in even steps', () => {
  const s = paceSeries(path([300, 400]));
  expect(s.length).toBeGreaterThan(15);
  expect(s[0].speed).toBeCloseTo(1000 / 300, 3);
  expect(s[s.length - 1].speed).toBeCloseTo(1000 / 400, 3);
});

describe('auto-pause', () => {
  const legs: Leg[] = [{ seconds: 200, speed: 3 }, { seconds: 60, speed: 0 }, { seconds: 200, speed: 3 }];
  const { points, end } = simulate(legs, { drift: 3 });
  const events = [{ type: 'start' as const, t: T0 }, { type: 'finish' as const, t: end }];
  it('takes a red light out of the time, not out of the distance', () => {
    const on = RunTracker.rebuild(events, points, true);
    const off = RunTracker.rebuild(events, points, false);
    expect(off.movingMs(end)).toBe(460_000);
    expect(Math.abs(on.movingMs(end) - 400_000)).toBeLessThan(4000);
    expect(on.distanceM).toBe(off.distanceM);
  });
  it('says so while standing, and stops saying so when running', () => {
    const live = new RunTracker(true);
    live.addEvent(events[0]);
    points.slice(0, 230).forEach((p) => live.addPoint(p));
    expect(live.isAutoPaused(T0 + 230_000)).toBe(true);
    points.slice(230, 270).forEach((p) => live.addPoint(p));
    expect(live.isAutoPaused(T0 + 270_000)).toBe(false);
  });
  it('handles pausing and resuming by hand during a stop', () => {
    const byHand = [
      events[0],
      { type: 'pause' as const, t: T0 + 220_000 },
      { type: 'resume' as const, t: T0 + 250_000 },
      events[1],
    ];
    const rebuilt = RunTracker.rebuild(byHand, points, true);
    expect(Math.abs(rebuilt.movingMs(end) - 400_000)).toBeLessThan(5000);
    const live = new RunTracker(true);
    let e = 0;
    for (const p of points) {
      while (byHand[e] && byHand[e].t <= p.t) live.addEvent(byHand[e++]);
      live.addPoint(p);
    }
    live.addEvent(events[1]);
    expect(live.movingMs(end)).toBe(rebuilt.movingMs(end));
  });
});

describe('totals', () => {
  const at = (m: number, d: number, h = 10) => new Date(2026, m - 1, d, h).getTime();
  const runs = [
    { startedAt: at(12, 26), distanceM: 5000, movingMs: 1 },
    { startedAt: at(12, 21, 0), distanceM: 3000, movingMs: 1 },
    { startedAt: at(12, 20, 23), distanceM: 7000, movingMs: 1 },
    { startedAt: at(11, 30), distanceM: 1000, movingMs: 1 },
  ];
  it('starts weeks on Monday', () => {
    expect(weekStart(at(12, 26))).toBe(at(12, 21, 0));
    const w = weeklyTotals(runs, at(12, 26), 8);
    expect(w[7].distanceM).toBe(8000);
    expect(w[6].distanceM).toBe(7000);
    expect(w[4].distanceM).toBe(1000);
  });
  it('adds up months', () => {
    expect(monthTotal(runs, at(12, 26), 0).distanceM).toBe(15000);
    expect(monthTotal(runs, at(12, 26), 1).distanceM).toBe(1000);
  });
  it('survives new year and summer time', () => {
    expect(new Date(monthTotal([], at(1, 5), 1).start).getMonth()).toBe(11);
    for (const w of weeklyTotals([], at(4, 8), 8)) expect(new Date(w.start).getHours()).toBe(0);
  });
});

it('writes GPX with a segment per part and safe names', () => {
  const { points } = simulate([{ seconds: 30, speed: 3 }], {});
  points[3] = { ...points[3], acc: 90 };
  const gpx = toGpx('Me & <you>', [
    { type: 'start', t: T0 },
    { type: 'pause', t: T0 + 10_000 },
    { type: 'resume', t: T0 + 20_000 },
    { type: 'finish', t: T0 + 30_000 },
  ], points);
  expect(gpx.match(/<trkseg>/g)).toHaveLength(2);
  expect(gpx.match(/<trkpt /g)).toHaveLength(20);
  expect(gpx).toContain('Me &amp; &lt;you&gt;');
});

it('speaks times in words', () => {
  expect(spokenDuration(331_000)).toBe('5 minutes 31 seconds');
  expect(spokenDuration(3_661_000)).toBe('1 hour 1 minute 1 second');
});
