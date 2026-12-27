import { useSyncExternalStore } from 'react';
import { config } from './config';
import { getSetting, isOn, setSetting } from './db';
import { lengths, nearest, type Place } from './lib/geo';
import { Navigator, type Guidance } from './lib/navigator';
import type { Plan } from './lib/plan';
import type { GpsPoint } from './lib/types';
import { followRoute } from './platform/follow';
import { routeTo } from './routing';
import { speak } from './voice';

/** The route being followed. It survives the app being closed, like the run itself. */
export type NavigationState = { plan: Plan | null; guidance: Guidance | null; searching: boolean; stopped: { plan: Plan; along: number } | null };

let state: NavigationState = { plan: null, guidance: null, searching: false, stopped: null };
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

/** `sameWay`: the pretend runner on the PC stays where it is. */
function use(plan: Plan | null, along = 0, sameWay = false) {
  navigator = plan && new Navigator(plan, along);
  savedAt = along;
  setSetting('route', plan ? JSON.stringify(plan) : '');
  setSetting('routeAlong', String(along));
  if (!sameWay) followRoute(plan?.line ?? null);
  set({ plan, guidance: navigator?.guidance ?? null, searching: false, stopped: null });
}

export const chooseRoute = (plan: Plan) => use(plan);
export const clearRoute = () => use(null);

/** Quiet, and off the map, but not forgotten. */
export function stopDirections() {
  const { plan, guidance } = state;
  if (!plan) return;
  use(null, 0, true);
  set({ stopped: { plan, along: guidance?.along ?? 0 } });
}

/** Goes on with the route from where you are now, or from where you stopped it if you're somewhere else. */
export function resumeDirections(here: Place | null) {
  if (!state.stopped) return;
  const { plan, along } = state.stopped;
  const now = here && nearest(plan.line, lengths(plan.line), here, Math.max(0, along - 20), Infinity);
  use(plan, now && now.off <= config.onRouteM ? now.along : along, true);
}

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
