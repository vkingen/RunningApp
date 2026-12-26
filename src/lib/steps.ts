import type { RunEvent } from './types';

/** Steps counted during a run, as [time, the phone's running total]. */
export type StepSample = [t: number, total: number];

/** Adds up only what was counted while recording. The phone's total starts again from 0 after a restart. */
export function countSteps(samples: StepSample[], isMoving: (t: number) => boolean) {
  let sum = 0;
  for (let i = 1; i < samples.length; i++) {
    const more = samples[i][1] - samples[i - 1][1];
    if (more > 0 && isMoving(samples[i][0])) sum += more;
  }
  return Math.round(sum);
}

/** Whether the run was being recorded just before `t`. */
export function wasRecording(events: RunEvent[], t: number) {
  const last = events.filter((e) => e.t < t).pop();
  return last?.type === 'start' || last?.type === 'resume';
}

/** Steps per minute over the last seconds, or null when there is too little to go on. */
export function cadenceNow(samples: StepSample[], now: number, windowMs = 20_000) {
  const recent = samples.filter(([t]) => now - t <= windowMs);
  if (recent.length < 2) return null;
  const [t0, first] = recent[0];
  const [t1, last] = recent[recent.length - 1];
  if (t1 - t0 < 8000 || last <= first) return null;
  return Math.round(((last - first) / (t1 - t0)) * 60_000);
}

/** 2026-12-26 in the phone's own time zone. */
export function dayOf(t: number) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function perDay(hours: [number, number][]) {
  const days = new Map<string, number>();
  for (const [t, steps] of hours) days.set(dayOf(t), (days.get(dayOf(t)) ?? 0) + steps);
  return days;
}

/** The last `count` days, oldest first. Days without any count are null. */
export function lastDays(saved: Map<string, number>, now: number, count: number) {
  const d = new Date(now);
  return Array.from({ length: count }, (_, i) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (count - 1 - i), 12).getTime();
    return { t: day, steps: saved.get(dayOf(day)) ?? null };
  });
}

/** Days in a row that reached the goal. Today counts when it's done, and doesn't break the row before that. */
export function stepStreak(days: { steps: number | null }[], goal: number) {
  let i = days.length - 1;
  let streak = 0;
  if ((days[i]?.steps ?? 0) >= goal) streak++;
  for (i--; i >= 0 && (days[i].steps ?? 0) >= goal; i--) streak++;
  return streak;
}

export const formatSteps = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
