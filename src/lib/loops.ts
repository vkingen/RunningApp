import { fromMetres, type Place } from './geo';
import { feel, Pathfinder, roundTrips, type Step } from './pathfinder';
import type { StreetMap } from './streets';

/** Closer than this to where you already ran feels like the same way, even on the other pavement (metres). */
const BESIDE_M = 35;
/** Around the start the way out and the way home may come close (metres). */
const HOME_M = 120;

export type Loop = { steps: Step[]; m: number; /** Metres that run beside another part of the loop */ besideM: number; /** Dead end from the start that has to be used twice */ stemM: number };

/** 0 is a loop of exactly the right length that never comes near itself. */
export const badnessOf = (l: Loop, target: number) => Math.abs(l.m - target) / target + (2 * l.besideM) / l.m;

/**
 * Makes round trips that never use a street twice. The only exception is a start in a dead end: getting out
 * of it and back in is the same way.
 */
export class LoopFinder {
  private paths: Pathfinder;
  private home: number;
  private stem: Step[];
  private ok: (node: number) => boolean;
  private midX: Float64Array;
  private midY: Float64Array;

  constructor(private map: StreetMap, private here: Place, private onStreets: boolean) {
    this.paths = new Pathfinder(map, here);
    const { group, main } = roundTrips(map);
    this.ok = (n) => group[n] === main;
    this.home = this.paths.nearest(here, this.ok);
    this.stem = [];
    const { x, y } = this.paths;
    this.midX = Float64Array.from(map.streets, (s) => (x[s.a] + x[s.b]) / 2);
    this.midY = Float64Array.from(map.streets, (s) => (y[s.a] + y[s.b]) / 2);
    if (this.home < 0) throw new Error('There aren’t enough streets here for a loop.');
    // Standing in a dead end: walk out of it first.
    const door = this.paths.nearest(here);
    if (door !== this.home && Math.hypot(x[door] - x[this.home], y[door] - y[this.home]) > 25) {
      const out = this.paths.way(door, this.home, (s) => feel(map.streets[s], false));
      if (out && out.reduce((sum, s) => sum + map.streets[s.street].m, 0) < 600) {
        this.stem = out;
      }
    }
  }

  /** One loop of about `target` metres that starts off towards `degrees`. Null when water or rails are in the way. */
  find(target: number, degrees: number): Loop | null {
    const stemM = 2 * this.length(this.stem);
    const wanted = Math.max(500, target - stemM);
    let radius = wanted / (2 * Math.PI * 1.25);
    let best: Loop | null = null;
    const badness = (l: Loop) => badnessOf(l, target);
    for (let i = 0; i < 4; i++) {
      const steps = this.round(radius, degrees);
      if (!steps) {
        radius *= 0.8;
        continue;
      }
      const inside = this.length(steps);
      const loop: Loop = {
        steps: [...this.stem, ...steps, ...this.stem.map((s) => ({ ...s, forward: !s.forward })).reverse()],
        m: inside + stemM,
        besideM: this.beside(steps),
        stemM: stemM / 2,
      };
      if (!best || badness(loop) < badness(best)) best = loop;
      if (Math.abs(loop.m - target) / target < 0.04) break;
      radius *= Math.min(1.7, Math.max(0.5, wanted / inside));
    }
    return best;
  }

  private length(steps: Step[]) {
    return steps.reduce((sum, s) => sum + this.map.streets[s.street].m, 0);
  }

  /** Out over a circle that touches home, one stretch at a time. What was used is closed for the rest. */
  private round(radius: number, degrees: number): Step[] | null {
    const { x, y } = this.paths;
    const a = (degrees * Math.PI) / 180;
    const stops: number[] = [];
    for (const turn of [72, 144, 216, 288]) {
      const b = a + Math.PI + (turn * Math.PI) / 180;
      const spot = fromMetres(this.here, x[this.home] + radius * (Math.sin(a) + Math.sin(b)), y[this.home] + radius * (Math.cos(a) + Math.cos(b)));
      stops.push(this.paths.nearest(spot, this.ok));
    }
    return this.through(stops);
  }

  /** There, and back another way. Null when there is only one way. */
  thereAndBack(to: Place): Loop | null {
    const steps = this.through([this.paths.nearest(to, this.ok)]);
    if (!steps?.length) return null;
    const stemM = this.length(this.stem);
    return {
      steps: [...this.stem, ...steps, ...this.stem.map((s) => ({ ...s, forward: !s.forward })).reverse()],
      m: this.length(steps) + 2 * stemM,
      besideM: this.beside(steps),
      stemM,
    };
  }

  /** From home past the stops and home again. */
  private through(between: number[]): Step[] | null {
    const stops = [this.home, ...between, this.home];
    const used = new Set<number>();
    const visited = new Set<number>();
    const near = new Set<number>();
    const steps: Step[] = [];
    for (let i = 1; i < stops.length; i++) {
      if (stops[i] === stops[i - 1]) continue;
      const part = this.paths.way(stops[i - 1], stops[i], (s) => {
        if (used.has(s)) return Infinity;
        const street = this.map.streets[s];
        // Meeting an earlier part at a junction is allowed, but not nice.
        const touch = visited.has(street.a) || visited.has(street.b) ? 60 : 0;
        return feel(street, this.onStreets) * (near.has(s) ? 6 : 1) + touch;
      });
      if (!part) return null;
      for (const p of part) {
        used.add(p.street);
        const { a: from, b: to } = this.map.streets[p.street];
        if (from !== stops[i] && from !== this.home) visited.add(from);
        if (to !== stops[i] && to !== this.home) visited.add(to);
      }
      steps.push(...part);
      this.markNear(part, near);
    }
    return between.length === 1 ? steps : this.withoutSpikes(this.shortened(this.withoutSpikes(steps)));
  }

  /** Streets right beside the way so far, like the other pavement. */
  private markNear(part: Step[], near: Set<number>) {
    const { x, y } = this.paths;
    const cells = new Set<string>();
    const cell = (px: number, py: number) => `${Math.round(px / BESIDE_M)},${Math.round(py / BESIDE_M)}`;
    for (const { street } of part) {
      const { a, b, m } = this.map.streets[street];
      const n = Math.max(1, Math.ceil(m / 20));
      for (let i = 0; i <= n; i++) {
        const px = x[a] + ((x[b] - x[a]) * i) / n;
        const py = y[a] + ((y[b] - y[a]) * i) / n;
        if (Math.hypot(px - x[this.home], py - y[this.home]) > HOME_M) cells.add(cell(px, py));
      }
    }
    for (let s = 0; s < this.midX.length; s++) if (cells.has(cell(this.midX[s], this.midY[s]))) near.add(s);
  }

  private nodesOf(steps: Step[]) {
    const { streets } = this.map;
    return [this.home, ...steps.map((s) => (s.forward ? streets[s.street].b : streets[s.street].a))];
  }

  /** Up one pavement and down the other isn't a loop. Where a way there exists, go straight across. */
  private shortened(steps: Step[]) {
    const { x, y } = this.paths;
    let result = steps;
    for (let cuts = 0; cuts < 12; cuts++) {
      const nodes = this.nodesOf(result);
      const along = [0];
      for (const s of result) along.push(along[along.length - 1] + this.map.streets[s.street].m);
      let next: Step[] | null = null;
      for (let i = 0; i < nodes.length && !next; i++) {
        for (let k = nodes.length - 1; k > i + 1; k--) {
          const m = along[k] - along[i];
          if (m > 700 || m < 90 || Math.hypot(x[nodes[i]] - x[nodes[k]], y[nodes[i]] - y[nodes[k]]) > 45) continue;
          const kept = new Set([...result.slice(0, i), ...result.slice(k)].map((s) => s.street));
          const across = this.paths.way(nodes[i], nodes[k], (s) => (kept.has(s) ? Infinity : feel(this.map.streets[s], false)));
          if (!across || this.length(across) > m * 0.5) continue;
          next = [...result.slice(0, i), ...across, ...result.slice(k)];
          break;
        }
      }
      if (!next) break;
      result = next;
    }
    return result;
  }

  /** A stop can lie a little off the best way, which gives a small extra round. Cut straight past it. */
  private withoutSpikes(steps: Step[]) {
    const { streets } = this.map;
    const nodes = this.nodesOf(steps);
    const result = [...steps];
    for (let i = 1; i < nodes.length - 1; i++) {
      let m = 0;
      for (let k = i + 1; k < nodes.length - 1 && m < 500; k++) {
        m += streets[result[k - 1].street].m;
        if (nodes[k] === nodes[i] && m < 500) {
          result.splice(i, k - i);
          nodes.splice(i, k - i);
          i--;
          break;
        }
      }
    }
    return result;
  }

  /** How many metres run right beside an earlier part, away from home. */
  private beside(steps: Step[]) {
    const { x, y } = this.paths;
    const points: { x: number; y: number; at: number }[] = [];
    let at = 0;
    for (const { street, forward } of steps) {
      const s = this.map.streets[street];
      const [a, b] = forward ? [s.a, s.b] : [s.b, s.a];
      const n = Math.max(1, Math.round(s.m / 15));
      for (let i = 0; i < n; i++) points.push({ x: x[a] + ((x[b] - x[a]) * i) / n, y: y[a] + ((y[b] - y[a]) * i) / n, at: at + (s.m * i) / n });
      at += s.m;
    }
    let count = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (Math.hypot(p.x - x[this.home], p.y - y[this.home]) < HOME_M) continue;
      for (let k = 0; k < i; k++) {
        if (p.at - points[k].at > 150 && Math.hypot(points[k].x - p.x, points[k].y - p.y) < BESIDE_M * 0.7) {
          count++;
          break;
        }
      }
    }
    return points.length ? (at * count) / points.length : 0;
  }
}
