import { weeklyTotals } from './analysis';

/** What the app can say about your training from the runs it has. Plain sums, no secrets. */

export type RunFacts = { startedAt: number; distanceM: number; movingMs: number; steps?: number | null };
/** A fastest stretch within a run */
export type Effort = { distance: number; ms: number; startedAt: number };
export type RaceGoal = { distance: number; ms: number; /** The day, as a time */ day: number };

const DAY = 86_400_000;
const WEEK = 7 * DAY;

/**
 * The time you could run over another distance, by Riegel's formula: going twice as far makes you about 6%
 * slower per kilometre. It works best between distances that aren't too different.
 */
export const predict = (e: { distance: number; ms: number }, distance: number) => e.ms * (distance / e.distance) ** 1.06;

/** Your best estimated time over a distance, from everything you ran in a period. Null without a run of 2 km or more. */
export function estimate(runs: RunFacts[], efforts: Effort[], distance: number, from: number, to: number) {
  const all = [
    ...runs.filter((r) => r.distanceM >= 2000).map((r) => ({ distance: r.distanceM, ms: r.movingMs, startedAt: r.startedAt })),
    // One fast kilometre says little about a longer run.
    ...efforts.filter((e) => e.distance >= 2000),
  ].filter((e) => e.startedAt >= from && e.startedAt < to && e.ms > 0);
  if (!all.length) return null;
  return Math.min(...all.map((e) => predict(e, distance)));
}

/** The estimate as it was at the end of each of the last weeks, looking back six weeks every time. */
export function formOverTime(runs: RunFacts[], efforts: Effort[], distance: number, now: number, weeks = 12) {
  return Array.from({ length: weeks }, (_, i) => {
    const t = now - (weeks - 1 - i) * WEEK;
    return { t, ms: estimate(runs, efforts, distance, t - 6 * WEEK, t + 1) };
  });
}

export type Block = { runs: number; km: number; longestKm: number; /** Metres per second */ speed: number | null; cadence: number | null };

/** Four weeks ending at a moment. */
export function block(runs: RunFacts[], end: number): Block {
  const inside = runs.filter((r) => r.startedAt >= end - 4 * WEEK && r.startedAt < end);
  const m = inside.reduce((sum, r) => sum + r.distanceM, 0);
  const ms = inside.reduce((sum, r) => sum + r.movingMs, 0);
  const counted = inside.filter((r) => r.steps);
  const steps = counted.reduce((sum, r) => sum + r.steps!, 0);
  const minutes = counted.reduce((sum, r) => sum + r.movingMs, 0) / 60_000;
  return {
    runs: inside.length,
    km: m / 1000,
    longestKm: Math.max(0, ...inside.map((r) => r.distanceM)) / 1000,
    speed: ms ? m / (ms / 1000) : null,
    cadence: minutes ? steps / minutes : null,
  };
}

/** Whole weeks in a row that reached both goals. The current week counts once it has. */
export function goalStreak(runs: RunFacts[], now: number, km: number, times: number) {
  const reached = weeklyTotals(runs, now, 104).map((w) => w.distanceM >= km * 1000 && w.runs >= times);
  let count = reached.pop() ? 1 : 0;
  while (reached.pop()) count++;
  return count;
}

/** Sentences about the last weeks, the most useful first. Only things the numbers show. */
export function remarks(runs: RunFacts[], now: number): string[] {
  const result: string[] = [];
  const last = block(runs, now);
  const before = block(runs, now - 4 * WEEK);
  const weeks = weeklyTotals(runs, now, 5);
  const thisWeek = weeks[4].distanceM / 1000;
  const usual = weeks.slice(0, 4).reduce((sum, w) => sum + w.distanceM, 0) / 4000;
  if (usual >= 3 && thisWeek > usual * 1.3) {
    result.push(`This week is already ${Math.round((thisWeek / usual - 1) * 100)}% more than your average of the four weeks before. Build up gradually.`);
  }
  const latest = Math.max(0, ...runs.map((r) => r.startedAt));
  const rest = Math.floor((now - latest) / DAY);
  if (latest && rest >= 10) result.push(`Your last run was ${rest} days ago. An easy one is enough to get going again.`);
  if (last.runs >= 2 && before.runs >= 2) {
    const more = last.km / before.km - 1;
    if (Math.abs(more) >= 0.1) result.push(`You ran ${Math.abs(Math.round(more * 100))}% ${more > 0 ? 'further' : 'less'} in these four weeks than in the four before.`);
    const faster = last.speed! / before.speed! - 1;
    if (Math.abs(faster) >= 0.015) {
      const [a, b] = [1000 / before.speed!, 1000 / last.speed!];
      result.push(`Your average pace is ${Math.abs(Math.round(a - b))} seconds per kilometre ${faster > 0 ? 'faster' : 'slower'}.${faster < 0 && more > 0.1 ? ' That is normal when you run more.' : ''}`);
    }
    if (last.longestKm > before.longestKm + 0.5) result.push(`Your longest run grew from ${before.longestKm.toFixed(1)} to ${last.longestKm.toFixed(1)} km.`);
  }
  return result;
}

export type Outlook = {
  days: number;
  /** Estimated time over the distance now, or null */
  now: number | null;
  /** How much faster you need to be, as a part. Zero or less means you are there. */
  gap: number | null;
  /** How much faster you got in the last six weeks, as a part */
  gained: number | null;
  longestKm: number;
};

/** Where you stand on the way to a race. */
export function outlook(goal: RaceGoal, runs: RunFacts[], efforts: Effort[], now: number): Outlook {
  const at = (t: number) => estimate(runs, efforts, goal.distance, t - 6 * WEEK, t + 1);
  const today = at(now);
  const earlier = at(now - 6 * WEEK);
  return {
    days: Math.max(0, Math.ceil((goal.day - now) / DAY)),
    now: today,
    gap: today === null ? null : 1 - goal.ms / today,
    gained: today === null || earlier === null ? null : 1 - today / earlier,
    longestKm: Math.max(0, ...runs.filter((r) => r.startedAt >= now - 6 * WEEK).map((r) => r.distanceM)) / 1000,
  };
}

/** Midnight, a number of days from now, so a date stays put when the clock changes. */
export function dayFrom(now: number, days: number) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}
