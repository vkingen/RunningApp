import { distance, lengths, placeAt, toMetres, type Place } from './geo';
import { feel, Pathfinder, type Step } from './pathfinder';
import type { Slices } from './slices';
import type { StreetMap } from './streets';

/**
 * Follows a drawing through the streets as closely as they allow. Every street costs more the further it is
 * from the line you drew, so the route hugs the drawing instead of taking the shortest way between points.
 */
export class Tracer {
  private paths: Pathfinder;
  private midX: Float64Array;
  private midY: Float64Array;
  private bearing: Float64Array;
  private cells = new Map<number, number[]>();

  constructor(private map: StreetMap, private origin: Place) {
    this.paths = new Pathfinder(map, origin);
    const { x, y } = this.paths;
    this.midX = Float64Array.from(map.streets, (s) => (x[s.a] + x[s.b]) / 2);
    this.midY = Float64Array.from(map.streets, (s) => (y[s.a] + y[s.b]) / 2);
    this.bearing = Float64Array.from(map.streets, (s) => Math.atan2(y[s.b] - y[s.a], x[s.b] - x[s.a]));
    map.streets.forEach((s, i) => {
      const n = Math.max(1, Math.ceil(s.m / 40));
      for (let k = 0; k <= n; k++) {
        const key = this.key(x[s.a] + ((x[s.b] - x[s.a]) * k) / n, y[s.a] + ((y[s.b] - y[s.a]) * k) / n);
        const cell = this.cells.get(key);
        if (!cell) this.cells.set(key, [i]);
        else if (cell[cell.length - 1] !== i) cell.push(i);
      }
    });
  }

  private key = (px: number, py: number) => Math.floor(px / 60) * 100_000 + Math.floor(py / 60);

  /**
   * A quick guess of how well streets lie under a drawing, 0 is perfect: for spots along it, how far the
   * nearest street is that also runs the right way.
   */
  guess(drawing: Place[]) {
    const along = lengths(drawing);
    const total = along[along.length - 1];
    const n = Math.min(120, Math.ceil(total / 45));
    const { x, y } = this.paths;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const p = toMetres(this.origin, placeAt(drawing, along, (total * i) / n));
      const q = toMetres(this.origin, placeAt(drawing, along, Math.min(total, (total * i) / n + 30)));
      const way = Math.atan2(q.y - p.y, q.x - p.x);
      let best = 90;
      for (const dx of [-60, 0, 60]) {
        for (const dy of [-60, 0, 60]) {
          for (const s of this.cells.get(this.key(p.x + dx, p.y + dy)) ?? []) {
            const { a, b } = this.map.streets[s];
            const off = between(p.x, p.y, x[a], y[a], x[b], y[b]);
            const turn = Math.abs(Math.sin(this.bearing[s] - way));
            best = Math.min(best, off + 60 * turn);
          }
        }
      }
      sum += best;
    }
    return sum / n;
  }

  /** The route itself, or null when a part of the drawing has no streets near it. */
  *trace(drawing: Place[]): Slices<Step[] | null> {
    const line = drawing.map((p) => toMetres(this.origin, p));
    const along = lengths(drawing);
    const total = along[along.length - 1];
    const every = Math.min(110, Math.max(60, total / 60));
    const spots = Math.max(3, Math.round(total / every));
    /** Where on the drawing each stop is, in spots */
    const at: number[] = [];
    const stops: { node: number; off: number }[][] = [];
    const { x, y } = this.paths;
    for (let i = 0; i <= spots; i++) {
      const p = toMetres(this.origin, placeAt(drawing, along, (total * i) / spots));
      const near: { node: number; off: number }[] = [];
      for (let n = 0; n < x.length; n++) {
        const off = Math.hypot(x[n] - p.x, y[n] - p.y);
        if (off < 260 && this.map.at[n].length > 1) near.push({ node: n, off });
      }
      near.sort((a, b) => a.off - b.off);
      // Not all of the closest: ten corners of the same crossing give no choice.
      const picked: typeof near = [];
      for (const c of near) {
        if (picked.length === 7) break;
        if (picked.every((o) => Math.hypot(x[o.node] - x[c.node], y[o.node] - y[c.node]) > 22)) picked.push(c);
      }
      // Water or rails: go round a short gap, but a long one can't be drawn.
      if (!picked.length) {
        if (i - (at[at.length - 1] ?? 0) > 4 || i === 0 || i === spots) return null;
        continue;
      }
      stops.push(picked);
      at.push(i);
    }
    const count = stops.length - 1;
    const closed = distance(drawing[0], drawing[drawing.length - 1]) < 30;

    /** What a street costs on the way from stop i-1 to stop i. */
    const priceAt = (i: number) => {
      const from = Math.max(0, ((at[i - 1] - 0.6) / spots) * total);
      const to = Math.min(total, ((at[i] + 0.6) / spots) * total);
      const piece: { x: number; y: number }[] = [];
      for (let k = 0; k < line.length; k++) if (along[k] >= from && along[k] <= to) piece.push(line[k]);
      const a = toMetres(this.origin, placeAt(drawing, along, from));
      const b = toMetres(this.origin, placeAt(drawing, along, to));
      const part = [a, ...piece, b];
      const known = new Map<number, number>();
      return (s: number) => {
        let c = known.get(s);
        if (c === undefined) {
          const street = this.map.streets[s];
          const off = (px: number, py: number) => {
            let least = Infinity;
            for (let k = 1; k < part.length; k++) least = Math.min(least, between(px, py, part[k - 1].x, part[k - 1].y, part[k].x, part[k].y));
            return least;
          };
          const away = (off(this.midX[s], this.midY[s]) * 2 + off(x[street.a], y[street.a]) + off(x[street.b], y[street.b])) / 4;
          c = feel(street, false) * (1 + Math.min(20, (away / 30) ** 2));
          known.set(s, c);
        }
        return c;
      };
    };

    // The best chain of junctions, one near every spot on the drawing.
    let best: Step[] | null = null;
    let least = Infinity;
    const starts = closed ? stops[0].slice(0, 3) : [null];
    for (const start of starts) {
      const costs: number[][] = [stops[0].map((c) => (start && c !== start ? Infinity : (c.off / 12) ** 2))];
      const back: number[][] = [[]];
      for (let i = 1; i <= count; i++) {
        yield;
        const price = priceAt(i);
        const ends = i === count && start ? [start] : stops[i];
        if (i === count && start) stops[i] = ends;
        const targets = new Set(ends.map((c) => c.node));
        const row = ends.map(() => Infinity);
        const from = ends.map(() => -1);
        stops[i - 1].forEach((c, k) => {
          if (costs[i - 1][k] === Infinity) return;
          const found = this.paths.reach(c.node, targets, price, 9000);
          ends.forEach((e, j) => {
            const way = found.get(e.node);
            if (way === undefined) return;
            // Standing still means a part of the drawing is skipped.
            const cost = costs[i - 1][k] + way + (e.off / 12) ** 2 + (e.node === c.node ? every * 1.5 : 0);
            if (cost < row[j]) {
              row[j] = cost;
              from[j] = k;
            }
          });
        });
        costs.push(row);
        back.push(from);
      }
      const end = costs[count].indexOf(Math.min(...costs[count]));
      if (costs[count][end] >= least) continue;
      least = costs[count][end];
      const chain = [end];
      for (let i = count; i > 0; i--) chain.unshift(back[i][chain[0]]);
      const steps: Step[] = [];
      for (let i = 1; i <= count; i++) {
        const a = stops[i - 1][chain[i - 1]].node;
        const b = stops[i][chain[i]].node;
        if (a !== b) steps.push(...(this.paths.way(a, b, priceAt(i)) ?? []));
      }
      best = steps;
    }
    return best && this.tidy(best);
  }

  /** In and straight back out again shows up as a spike in the drawing. */
  private tidy(steps: Step[]) {
    const { streets } = this.map;
    const result = [...steps];
    for (let i = 1; i < result.length; i++) {
      let k = 0;
      let m = 0;
      while (i - 1 - k >= 0 && i + k < result.length && result[i - 1 - k].street === result[i + k].street && result[i - 1 - k].forward !== result[i + k].forward) {
        m += streets[result[i + k].street].m;
        k++;
      }
      // Longer ones are meant: the arm of an E is there and back too.
      if (k === 0 || m > 70) continue;
      result.splice(i - k, 2 * k);
      i = Math.max(0, i - k - 1);
    }
    return result;
  }
}

/** Distance from a point to a straight piece. */
function between(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
