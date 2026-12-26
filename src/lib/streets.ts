import { distance, type Place } from './geo';
import { atOnce, type Slices } from './slices';
import { fromTile, readTile, type TileFeature } from './tiles';

/** A piece of street between two junctions. */
export type Street = {
  a: number;
  b: number;
  /** From `a` to `b` */
  line: Place[];
  m: number;
  name: string;
  kind: 'street' | 'path' | 'steps' | 'service' | 'busy';
};

/** All streets in an area as junctions and what connects them, for finding routes on the phone itself. */
export type StreetMap = {
  nodes: Place[];
  streets: Street[];
  /** Per junction, the numbers of the streets that meet there */
  at: number[][];
};

export type Tile = { x: number; y: number; bytes: Uint8Array };

const EXTENT = 4096;
/** Tile units; one is about a third of a metre in Denmark. */
const SNAP = 3;
const CELL = 128;

type Way = { xs: number[]; ys: number[]; level: string; kind: Street['kind']; cuts: { seg: number; t: number; node: number }[] };

/** Which streets you can run on. Null for the rest: rails, ferries, motorways, private and closed ways. */
function kindOf({ type, tags }: TileFeature): Street['kind'] | null {
  if (type !== 2) return null;
  const { class: road, subclass, foot, access, indoor } = tags as Record<string, string>;
  if (foot === 'no' || foot === 'private' || indoor) return null;
  if (access === 'no' && foot !== 'yes' && foot !== 'designated') return null;
  if (road === 'path') return subclass === 'steps' ? 'steps' : subclass === 'platform' ? null : 'path';
  if (road === 'track') return 'path';
  if (road === 'minor') return 'street';
  if (road === 'service') return 'service';
  if (road === 'tertiary' || road === 'secondary' || road === 'primary') return 'busy';
  return null;
}

/** Keeps the part of a line inside its own tile. Tiles overlap a little, and streets would count double. */
function clip(line: { x: number; y: number }[]): { x: number; y: number }[][] {
  const parts: { x: number; y: number }[][] = [];
  let part: { x: number; y: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    let from = 0;
    let to = 1;
    for (const [p, d] of [[a.x, b.x - a.x], [a.y, b.y - a.y]]) {
      if (d === 0) {
        if (p < 0 || p > EXTENT) to = -1;
        continue;
      }
      const t0 = (0 - p) / d;
      const t1 = (EXTENT - p) / d;
      from = Math.max(from, Math.min(t0, t1));
      to = Math.min(to, Math.max(t0, t1));
    }
    if (from >= to) {
      if (part.length > 1) parts.push(part);
      part = [];
      continue;
    }
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (!part.length) part.push(at(from));
    part.push(at(to));
    if (to < 1) {
      parts.push(part);
      part = [];
    }
  }
  if (part.length > 1) parts.push(part);
  return parts;
}

/** Things by where they are, so looking around a spot doesn't mean looking at everything. */
class Grid<T> {
  private cells = new Map<number, T[]>();
  private key = (cx: number, cy: number) => cx * 1e6 + cy;
  add(x0: number, y0: number, x1: number, y1: number, item: T) {
    const [ax, bx] = [Math.floor(Math.min(x0, x1) / CELL), Math.floor(Math.max(x0, x1) / CELL)];
    const [ay, by] = [Math.floor(Math.min(y0, y1) / CELL), Math.floor(Math.max(y0, y1) / CELL)];
    for (let cx = ax; cx <= bx; cx++) {
      for (let cy = ay; cy <= by; cy++) {
        const k = this.key(cx, cy);
        const cell = this.cells.get(k);
        if (cell) cell.push(item);
        else this.cells.set(k, [item]);
      }
    }
  }
  /** May give an item more than once. */
  near(x: number, y: number, r: number, visit: (item: T) => void) {
    for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
      for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) this.cells.get(this.key(cx, cy))?.forEach(visit);
    }
  }
  all() {
    return this.cells.values();
  }
}

export const buildStreets = (tiles: Tile[]) => atOnce(readStreets(tiles));

export function* readStreets(tiles: Tile[]): Slices<StreetMap> {
  if (!tiles.length) return { nodes: [], streets: [], at: [] };
  const left = Math.min(...tiles.map((t) => t.x));
  const top = Math.min(...tiles.map((t) => t.y));
  const ways: Way[] = [];
  const names = new Grid<{ x0: number; y0: number; x1: number; y1: number; name: string }>();
  for (const tile of tiles) {
    yield;
    const layers = readTile(tile.bytes, ['transportation', 'transportation_name']);
    const dx = (tile.x - left) * EXTENT;
    const dy = (tile.y - top) * EXTENT;
    for (const f of layers.transportation?.features ?? []) {
      const kind = kindOf(f);
      if (!kind) continue;
      const level = `${f.tags.brunnel ?? ''}${f.tags.layer ?? ''}`;
      for (const line of f.lines) {
        for (const part of clip(line)) ways.push({ xs: part.map((p) => p.x + dx), ys: part.map((p) => p.y + dy), level, kind, cuts: [] });
      }
    }
    for (const f of layers.transportation_name?.features ?? []) {
      const name = f.tags.name;
      if (typeof name !== 'string' || f.type !== 2) continue;
      for (const line of f.lines) {
        for (let i = 1; i < line.length; i++) {
          const s = { x0: line[i - 1].x + dx, y0: line[i - 1].y + dy, x1: line[i].x + dx, y1: line[i].y + dy, name };
          names.add(s.x0, s.y0, s.x1, s.y1, s);
        }
      }
    }
  }

  // Junctions. Points this close together are the same one.
  const spots: { x: number; y: number }[] = [];
  const known = new Grid<number>();
  const nodeAt = (x: number, y: number) => {
    let best = -1;
    let least = SNAP;
    known.near(x, y, SNAP, (i) => {
      const d = Math.hypot(spots[i].x - x, spots[i].y - y);
      if (d <= least) {
        least = d;
        best = i;
      }
    });
    if (best >= 0) return best;
    spots.push({ x, y });
    known.add(x, y, x, y, spots.length - 1);
    return spots.length - 1;
  };

  type Seg = { way: number; seg: number };
  const segments = new Grid<Seg>();
  ways.forEach((w, way) => {
    for (let seg = 1; seg < w.xs.length; seg++) segments.add(w.xs[seg - 1], w.ys[seg - 1], w.xs[seg], w.ys[seg], { way, seg });
  });

  // An end that touches another street joins it.
  let count = 0;
  for (const w of ways) {
    if (++count % 300 === 0) yield;
    for (const end of [0, w.xs.length - 1]) {
      const [x, y] = [w.xs[end], w.ys[end]];
      const node = nodeAt(x, y);
      w.cuts.push(end === 0 ? { seg: 1, t: 0, node } : { seg: end, t: 1, node });
      segments.near(x, y, SNAP, ({ way, seg }) => {
        const o = ways[way];
        if (o === w) return;
        const [ax, ay] = [o.xs[seg - 1], o.ys[seg - 1]];
        const [dx, dy] = [o.xs[seg] - ax, o.ys[seg] - ay];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(ax + dx * t - x, ay + dy * t - y) <= SNAP) o.cuts.push({ seg, t, node });
      });
    }
  }
  // Streets that cross at the same height join too. Bridges and tunnels don't join what they cross.
  for (const cell of segments.all()) {
    if (++count % 60 === 0) yield;
    for (let i = 0; i < cell.length; i++) {
      const p = ways[cell[i].way];
      const s = cell[i].seg;
      const [ax, ay, bx, by] = [p.xs[s - 1], p.ys[s - 1], p.xs[s], p.ys[s]];
      for (let k = i + 1; k < cell.length; k++) {
        const q = ways[cell[k].way];
        if (q === p || q.level !== p.level) continue;
        const n = cell[k].seg;
        const [cx, cy, dx, dy] = [q.xs[n - 1], q.ys[n - 1], q.xs[n], q.ys[n]];
        const det = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
        if (det === 0) continue;
        const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / det;
        const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / det;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const node = nodeAt(ax + (bx - ax) * t, ay + (by - ay) * t);
        p.cuts.push({ seg: s, t, node });
        q.cuts.push({ seg: n, t: u, node });
      }
    }
  }

  const nodes = spots.map((s) => fromTile(left + s.x / EXTENT, top + s.y / EXTENT));
  const nameNear = (x: number, y: number, dx: number, dy: number) => {
    let best = '';
    let least = 6;
    names.near(x, y, 6, (s) => {
      const [ex, ey] = [s.x1 - s.x0, s.y1 - s.y0];
      const size = Math.hypot(ex, ey) * Math.hypot(dx, dy);
      if (!size || Math.abs(ex * dy - ey * dx) / size > 0.4) return;
      const t = Math.min(1, Math.max(0, ((x - s.x0) * ex + (y - s.y0) * ey) / (ex * ex + ey * ey)));
      const d = Math.hypot(s.x0 + ex * t - x, s.y0 + ey * t - y);
      if (d < least) {
        least = d;
        best = s.name;
      }
    });
    return best;
  };

  const streets: Street[] = [];
  const at: number[][] = nodes.map(() => []);
  const seen = new Set<string>();
  for (const w of ways) {
    if (++count % 300 === 0) yield;
    w.cuts.sort((a, b) => a.seg - b.seg || a.t - b.t);
    for (let i = 1; i < w.cuts.length; i++) {
      const a = w.cuts[i - 1];
      const b = w.cuts[i];
      const inside: Place[] = [];
      for (let k = a.seg; k < b.seg; k++) inside.push(fromTile(left + w.xs[k] / EXTENT, top + w.ys[k] / EXTENT));
      if (a.node === b.node && inside.length < 2) continue;
      const line = [nodes[a.node], ...inside, nodes[b.node]];
      let m = 0;
      for (let k = 1; k < line.length; k++) m += distance(line[k - 1], line[k]);
      // Two streets on top of each other, for example a cycle path drawn along a road
      const key = `${Math.min(a.node, b.node)},${Math.max(a.node, b.node)},${Math.round(m / 3)}`;
      if (m < 0.5 || seen.has(key)) continue;
      seen.add(key);
      const s = b.seg - a.seg > 1 ? Math.floor((a.seg + b.seg) / 2) : b.t > 0 ? b.seg : a.seg;
      const from = s === a.seg ? a.t : 0;
      const to = s === b.seg ? b.t : 1;
      const half = (from + to) / 2;
      const [dx, dy] = [w.xs[s] - w.xs[s - 1], w.ys[s] - w.ys[s - 1]];
      const name = nameNear(w.xs[s - 1] + dx * half, w.ys[s - 1] + dy * half, dx, dy);
      at[a.node].push(streets.length);
      if (b.node !== a.node) at[b.node].push(streets.length);
      streets.push({ a: a.node, b: b.node, line, m, name, kind: w.kind });
    }
  }
  return { nodes, streets, at };
}
