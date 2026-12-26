import type { GpsPoint } from '../src/lib/types';

/** Repeatable random numbers, so tests give the same result every time. */
export function random(seed: number) {
  let s = seed;
  const uniform = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(uniform() + 1e-12)) * Math.cos(2 * Math.PI * uniform());
}

export const T0 = Date.UTC(2026, 11, 26, 9);
const LAT = 55.6761;
const LON = 12.5683;

export type Leg = { seconds: number; speed: number; turn?: number };

/**
 * A run in Copenhagen seen through a phone: a slowly drifting position error, some jitter on top,
 * and a speed reading that is a little off.
 */
export function simulate(legs: Leg[], { drift = 4, jitter = 1, speedNoise = 0.3, seed = 1, chip = true } = {}) {
  const n = random(seed);
  const points: GpsPoint[] = [];
  let x = 0, y = 0, dir = 0.7, dx = 0, dy = 0, trueM = 0, t = T0;
  const keep = Math.exp(-1 / 25);
  for (const leg of legs) {
    for (let i = 0; i < leg.seconds; i++) {
      points.push({
        t,
        lat: LAT + (y + dy + n() * jitter) / 111195,
        lon: LON + (x + dx + n() * jitter) / (111195 * Math.cos((LAT * Math.PI) / 180)),
        acc: Math.max(3, drift * 1.4),
        alt: 5,
        speed: chip ? Math.max(0, leg.speed + n() * (leg.speed ? speedNoise : 0.1)) : null,
        heading: chip ? ((dir + n() * 0.1) * 180) / Math.PI : null,
      });
      dir += leg.turn ?? 0;
      x += Math.sin(dir) * leg.speed;
      y += Math.cos(dir) * leg.speed;
      trueM += leg.speed;
      dx = dx * keep + n() * drift * Math.sqrt(1 - keep * keep);
      dy = dy * keep + n() * drift * Math.sqrt(1 - keep * keep);
      t += 1000;
    }
  }
  return { points, trueM, end: t };
}

/** Roughly city running: blocks with corners, one long bend. */
export const cityRun: Leg[] = Array.from({ length: 16 }, (_, i) => [
  { seconds: 90, speed: 2.9 },
  { seconds: 4, speed: 2.5, turn: (i % 3 ? 1 : -1) * 0.39 },
  { seconds: 40, speed: 3, turn: 0.01 },
]).flat();
