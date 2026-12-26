import type { PathPoint } from './types';

export type Split = {
  km: number;
  /** 1000 except for the last, unfinished kilometre */
  metres: number;
  ms: number;
};

/** Running time at the moment a distance was reached. */
function movingAt(path: PathPoint[], d: number) {
  let lo = 0;
  let hi = path.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (path[mid].d < d) lo = mid + 1;
    else hi = mid;
  }
  const b = path[lo];
  const a = path[lo - 1];
  if (!a || b.d === a.d) return b.moving;
  return a.moving + ((b.moving - a.moving) * (d - a.d)) / (b.d - a.d);
}

export function splits(path: PathPoint[]): Split[] {
  const total = path[path.length - 1]?.d ?? 0;
  const result: Split[] = [];
  let before = 0;
  for (let km = 1; km * 1000 <= total; km++) {
    const at = movingAt(path, km * 1000);
    result.push({ km, metres: 1000, ms: at - before });
    before = at;
  }
  const rest = total - result.length * 1000;
  // A few leftover metres give a meaningless pace.
  if (rest >= 100) {
    result.push({ km: result.length + 1, metres: rest, ms: path[path.length - 1].moving - before });
  }
  return result;
}

/**
 * Fastest time over a distance anywhere in the run, or null if the run is shorter.
 * Uses the real clock, stops included, so pausing can't make a record faster.
 */
export function fastest(path: PathPoint[], metres: number): number | null {
  let best: number | null = null;
  let i = 0;
  for (let j = 1; j < path.length; j++) {
    const from = path[j].d - metres;
    if (from < 0) continue;
    while (path[i + 1].d <= from) i++;
    const a = path[i];
    const b = path[i + 1];
    const start = b.d > a.d ? a.t + ((b.t - a.t) * (from - a.d)) / (b.d - a.d) : a.t;
    const ms = path[j].t - start;
    if (best === null || ms < best) best = ms;
  }
  return best;
}

export type PacePoint = { d: number; speed: number };

/** Speed along the run in even steps of distance, for the pace chart. */
export function paceSeries(path: PathPoint[]): PacePoint[] {
  const total = path[path.length - 1]?.d ?? 0;
  if (total < 300) return [];
  const step = Math.max(100, total / 60);
  const count = Math.floor(total / step);
  const result: PacePoint[] = [];
  for (let i = 0; i < count; i++) {
    const ms = movingAt(path, (i + 1) * step) - movingAt(path, i * step);
    if (ms > 0) result.push({ d: (i + 0.5) * step, speed: (step / ms) * 1000 });
  }
  return result;
}

/** Midnight at the start of the Monday of that week, in the phone's time zone. */
export function weekStart(t: number) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}

type Countable = { startedAt: number; distanceM: number; movingMs: number };
export type Total = { start: number; distanceM: number; movingMs: number; runs: number };

function total(runs: Countable[], start: number, end: number): Total {
  const inside = runs.filter((r) => r.startedAt >= start && r.startedAt < end);
  return {
    start,
    runs: inside.length,
    distanceM: inside.reduce((sum, r) => sum + r.distanceM, 0),
    movingMs: inside.reduce((sum, r) => sum + r.movingMs, 0),
  };
}

/** The last `count` weeks, oldest first, ending with this week. */
export function weeklyTotals(runs: Countable[], now: number, count: number) {
  const d = new Date(weekStart(now));
  const at = (weeks: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + weeks * 7).getTime();
  return Array.from({ length: count }, (_, i) => total(runs, at(i - count + 1), at(i - count + 2)));
}

/** This month is `ago` 0, last month is 1. */
export function monthTotal(runs: Countable[], now: number, ago: number) {
  const d = new Date(now);
  return total(
    runs,
    new Date(d.getFullYear(), d.getMonth() - ago, 1).getTime(),
    new Date(d.getFullYear(), d.getMonth() - ago + 1, 1).getTime(),
  );
}
