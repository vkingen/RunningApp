import { useSyncExternalStore } from 'react';
import { fromMetres, lengths, placeAt, toMetres, type Place } from '../lib/geo';

/** PC version only: a pretend runner on a loop around the Copenhagen lakes, and a clock that can run faster. */
export const simulator = {
  /** Metres per second */
  speed: 0,
  /** Seconds that pass per real second */
  rate: 1,
  signal: 'good' as 'good' | 'weak' | 'lost',
  permission: true,
  /** Runs a street away from the planned route */
  astray: false,
};
export type Simulator = typeof simulator;

const listeners = new Set<() => void>();
let snapshot = { ...simulator };

export function setSimulator(change: Partial<Simulator>) {
  Object.assign(simulator, change);
  snapshot = { ...simulator };
  listeners.forEach((l) => l());
}

export const useSimulator = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );

const LOOP = [
  [55.6742, 12.5512], [55.679, 12.5548], [55.6838, 12.5588], [55.6872, 12.5632], [55.6905, 12.568], [55.695, 12.5752],
  [55.6946, 12.5795], [55.69, 12.5738], [55.6862, 12.5668], [55.6815, 12.561], [55.6775, 12.5575], [55.6737, 12.5545],
];
const home: Place[] = [...LOOP, LOOP[0]].map(([lat, lon]) => ({ lat, lon }));

/** The line the runner follows: the lakes, or the planned route. */
let line = home;
let marks = lengths(line);
let metres = 0;

/** Puts the runner at the start of a planned route. Without one, back to the lakes. */
export function followRoute(route: Place[] | null) {
  const next = route && route.length > 1 ? route : home;
  if (next === home && line === home) return;
  line = next;
  marks = lengths(line);
  metres = 0;
}

let stepListener: ((total: number) => void) | null = null;
export const onStep = (l: typeof stepListener) => (stepListener = l);
let stepTotal = 0;

/** Pretend steps for the last days: more by day, some lazy Sundays. */
export function pastSteps(from: number, to: number): [number, number][] {
  const hours: [number, number][] = [];
  for (let t = from; t < to; t += 3600e3) {
    const d = new Date(t);
    const awake = d.getHours() >= 7 && d.getHours() < 22;
    const day = Math.floor(from / 864e5 + (t - from) / 864e5);
    hours.push([t, awake ? 300 + ((day * 7919 + d.getHours() * 104729) % 700) * (d.getDay() === 0 ? 0.4 : 1) : 0]);
  }
  if (hours.length) hours[hours.length - 1][1] += stepTotal;
  return hours;
}

const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(2 * Math.PI * Math.random());
let driftX = 0;
let driftY = 0;

function nextPosition(t: number) {
  const lap = marks[marks.length - 1];
  metres += simulator.speed;
  // Round and round the lakes, but a planned route ends.
  if (metres >= lap) metres = line === home ? metres % lap : lap;
  const moving = line === home || metres < lap;
  const here = placeAt(line, marks, metres);
  const { x, y } = toMetres(here, placeAt(line, marks, Math.min(lap, metres + 3)));
  const side = simulator.astray ? 90 : 0;
  const angle = Math.atan2(x, y);
  if (simulator.speed && moving) {
    stepTotal += (110 + simulator.speed * 18) / 60;
    stepListener?.(Math.round(stepTotal));
  }
  const error = simulator.signal === 'weak' ? 14 : 3;
  driftX = driftX * 0.96 + gauss() * error * 0.28;
  driftY = driftY * 0.96 + gauss() * error * 0.28;
  const place = fromMetres(here, driftX + side * Math.cos(angle), driftY - side * Math.sin(angle));
  return {
    timestamp: t,
    coordinates: { latitude: place.lat, longitude: place.lon },
    horizontalAccuracy: simulator.signal === 'weak' ? 24 : 5,
    altitude: 6,
    speed: simulator.speed && moving ? Math.max(0, simulator.speed + gauss() * 0.25) : 0,
    heading: ((angle * 180) / Math.PI + 360) % 360,
  };
}

const realNow = Date.now.bind(Date);
let ahead = 0;
Date.now = () => realNow() + ahead;

let listener: ((p: any) => void) | null = null;
export const listen = (l: typeof listener) => (listener = l);

let lastReal = realNow();
let lastPoint = realNow();
setInterval(() => {
  const real = realNow();
  // Browsers slow timers down in hidden tabs, so catch up on the seconds that were missed.
  const target = real + ahead + (real - lastReal) * (simulator.rate - 1);
  lastReal = real;
  while (lastPoint + 1000 <= target) {
    lastPoint += 1000;
    ahead = lastPoint - real;
    if (listener && simulator.signal !== 'lost') listener(nextPosition(lastPoint));
  }
  ahead = target - real;
}, 200);
