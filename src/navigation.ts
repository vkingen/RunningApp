import { useSyncExternalStore } from 'react';
import { config } from './config';
import { getSetting, isOn, setSetting } from './db';
import { Navigator, type Guidance } from './lib/navigator';
import type { Plan } from './lib/plan';
import type { GpsPoint } from './lib/types';
import { followRoute } from './platform/follow';
import { routeTo } from './routing';
import { speak } from './voice';

/** The route being followed. It survives the app being closed, like the run itself. */
export type NavigationState = { plan: Plan | null; guidance: Guidance | null; searching: boolean };

let state: NavigationState = { plan: null, guidance: null, searching: false };
let navigator: Navigator | null = null;
let savedAt = 0;
let nextTry = 0;
const listeners = new Set<() => void>();

function set(change: Partial<NavigationState>) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}

export const getNavigation = () => state;
export const useNavigation = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getNavigation, getNavigation);

function use(plan: Plan | null, along = 0) {
  navigator = plan && new Navigator(plan, along);
  savedAt = along;
  setSetting('route', plan ? JSON.stringify(plan) : '');
  setSetting('routeAlong', String(along));
  followRoute(plan?.line ?? null);
  set({ plan, guidance: navigator?.guidance ?? null, searching: false });
}

export const chooseRoute = (plan: Plan) => use(plan);
export const clearRoute = () => use(null);

/** Begin again from the start of the chosen route, for a new run. */
export const restartRoute = () => use(state.plan);

/** After the app was closed: goes on where we were. */
export function restoreRoute() {
  try {
    const saved = getSetting('route');
    if (saved) use(JSON.parse(saved), Number(getSetting('routeAlong') ?? 0));
  } catch {
    use(null);
  }
}

const say = (text: string | null) => {
  if (text && isOn('directions')) speak(text);
};

/** Called for every GPS point while recording. */
export function navigate(p: GpsPoint) {
  if (!navigator || (p.acc ?? 999) > config.maxAccuracyM) return;
  const guidance = navigator.update(p);
  set({ guidance });
  if (guidance.along - savedAt > 50) {
    savedAt = guidance.along;
    setSetting('routeAlong', String(Math.round(savedAt)));
  }
  say(guidance.say);

  const { plan } = navigator;
  if (plan.kind === 'to' && guidance.state === 'off' && navigator.offFor(p.t) > config.newWayAfterS * 1000) {
    if (!state.searching && p.t > nextTry) findNewWay(p, plan);
  }
}

async function findNewWay(p: GpsPoint, plan: Plan) {
  set({ searching: true });
  nextTry = p.t + 30_000;
  try {
    const next = await routeTo(p, plan.line[plan.line.length - 1], plan.name, false, { lit: isOn('lit') });
    // You may have chosen another route while this was being looked up.
    if (state.plan === plan) {
      use(next);
      say('New route found.');
    }
  } catch {
    // Without internet, the old line on the map still shows where to go.
  } finally {
    if (state.searching) set({ searching: false });
  }
}

/** The way back from here to where the run started. */
export async function goBackTo(here: GpsPoint, start: { lat: number; lon: number }) {
  use(await routeTo(here, start, 'Back to the start', false, { lit: isOn('lit') }));
}
