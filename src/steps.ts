import { useSyncExternalStore } from 'react';
import { loadDays, saveDays } from './db';
import { perDay } from './lib/steps';
import { phone } from './platform/phone';

/** All-day steps. Google Play services counts them on the phone, also when this app is closed. */
export type StepState = {
  /** off = not turned on yet, missing = this phone can't count */
  status: 'off' | 'on' | 'missing';
  days: Map<string, number>;
};

let state: StepState = { status: 'off', days: new Map() };
const listeners = new Set<() => void>();

function set(change: Partial<StepState>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

export const useSteps = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getSteps, getSteps);
export const getSteps = () => state;

const DAY = 86_400_000;

/** Fetches the last days and keeps them, because Google forgets them after ten. */
export async function refreshSteps() {
  if (!phone.isStepsAllowed()) return set({ status: 'off', days: loadDays() });
  try {
    if (!(await phone.startDailySteps())) return set({ status: 'missing', days: loadDays() });
    const now = Date.now();
    const d = new Date(now - 9 * DAY);
    const from = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    saveDays(perDay(await phone.readHourlySteps(from, now)));
    set({ status: 'on', days: loadDays() });
  } catch {
    // Keep showing what we have; the next look tries again.
    set({ status: 'on', days: loadDays() });
  }
}

/** Asks for permission and starts counting. False when it was refused. */
export async function turnOnSteps() {
  const allowed = await phone.requestStepPermission();
  await refreshSteps();
  return allowed;
}
