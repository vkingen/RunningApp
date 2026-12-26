import { toMetres, type Place } from './geo';
import type { Street, StreetMap } from './streets';

/** One street walked in one direction. */
export type Step = { street: number; forward: boolean };

/** How long each kind of street feels. Higher means it is avoided, unless it saves a lot. */
const FEEL: Record<Street['kind'], number> = { street: 1, path: 1, busy: 1.25, service: 1.5, steps: 3 };

/** Finds the easiest way between junctions. */
export class Pathfinder {
  readonly x: Float64Array;
  readonly y: Float64Array;
  private cost: Float64Array;
  private via: Int32Array;
  private mark: Int32Array;
  private round = 0;

  constructor(readonly map: StreetMap, readonly origin: Place) {
    const n = map.nodes.length;
    this.x = new Float64Array(n);
    this.y = new Float64Array(n);
    this.cost = new Float64Array(n);
    this.via = new Int32Array(n);
    this.mark = new Int32Array(n);
    map.nodes.forEach((p, i) => {
      const m = toMetres(origin, p);
      this.x[i] = m.x;
      this.y[i] = m.y;
    });
  }

  other(street: number, node: number) {
    const s = this.map.streets[street];
    return s.a === node ? s.b : s.a;
  }

  /**
   * The cheapest way from one junction to another, or null. `price` says what a street costs; Infinity closes it.
   * It must never be less than the street's length, or the search looks in the wrong direction.
   */
  way(from: number, to: number, price: (street: number) => number): Step[] | null {
    const { cost, via, mark, x, y } = this;
    const round = ++this.round;
    const heap = new Heap();
    cost[from] = 0;
    via[from] = -1;
    mark[from] = round;
    heap.push(from, 0);
    const done = new Set<number>();
    while (heap.size) {
      const node = heap.pop();
      if (node === to) break;
      if (done.has(node)) continue;
      done.add(node);
      for (const s of this.map.at[node]) {
        const next = this.other(s, node);
        if (next === node) continue;
        const c = cost[node] + price(s);
        if (c === Infinity || (mark[next] === round && cost[next] <= c)) continue;
        cost[next] = c;
        via[next] = s;
        mark[next] = round;
        heap.push(next, c + Math.hypot(x[next] - x[to], y[next] - y[to]));
      }
    }
    if (mark[to] !== round) return null;
    const steps: Step[] = [];
    for (let node = to; node !== from; ) {
      const street = via[node];
      const s = this.map.streets[street];
      // A street between the same two junctions can be either way round; `b` is where it ends when walked forward.
      const before = this.other(street, node);
      steps.push({ street, forward: s.b === node && s.a === before });
      node = before;
    }
    return steps.reverse();
  }

  /** What everyone's way costs from one junction, up to a limit. Used to compare many ends at once. */
  reach(from: number, targets: Set<number>, price: (street: number) => number, limit: number) {
    const { cost, via, mark } = this;
    const round = ++this.round;
    const heap = new Heap();
    const found = new Map<number, number>();
    cost[from] = 0;
    via[from] = -1;
    mark[from] = round;
    heap.push(from, 0);
    const done = new Set<number>();
    while (heap.size && found.size < targets.size) {
      const node = heap.pop();
      if (done.has(node)) continue;
      done.add(node);
      if (cost[node] > limit) break;
      if (targets.has(node)) found.set(node, cost[node]);
      for (const s of this.map.at[node]) {
        const next = this.other(s, node);
        const c = cost[node] + price(s);
        if (c > limit || (mark[next] === round && cost[next] <= c)) continue;
        cost[next] = c;
        via[next] = s;
        mark[next] = round;
        heap.push(next, c);
      }
    }
    return found;
  }

  /** The junction closest to a place, from the ones you allow. */
  nearest(p: Place, allowed: (node: number) => boolean = () => true) {
    const m = toMetres(this.origin, p);
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < this.x.length; i++) {
      const d = (this.x[i] - m.x) ** 2 + (this.y[i] - m.y) ** 2;
      if (d < least && allowed(i)) {
        least = d;
        best = i;
      }
    }
    return best;
  }
}

export const feel = (s: Street, onStreets: boolean) => s.m * FEEL[s.kind] * (onStreets && s.kind === 'path' ? 2.5 : 1);

/** Smallest first. */
class Heap {
  private items: number[] = [];
  private keys: number[] = [];
  get size() {
    return this.items.length;
  }
  push(item: number, key: number) {
    const { items, keys } = this;
    let i = items.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      items[i] = items[up];
      keys[i] = keys[up];
      i = up;
    }
    items[i] = item;
    keys[i] = key;
  }
  pop() {
    const { items, keys } = this;
    const top = items[0];
    const item = items.pop()!;
    const key = keys.pop()!;
    const n = items.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        items[i] = items[c];
        keys[i] = keys[c];
        i = c;
      }
      items[i] = item;
      keys[i] = key;
    }
    return top;
  }
}

/**
 * Junctions you can leave and come back to without using the same street twice. Dead ends, and everything
 * behind a single bridge, are not among them. Returns the group number of each junction and the biggest group.
 */
export function roundTrips(map: StreetMap) {
  const n = map.nodes.length;
  const order = new Int32Array(n);
  const low = new Int32Array(n);
  const single = new Uint8Array(map.streets.length);
  let count = 0;
  // Written without recursion, because a city is deeper than a phone's stack.
  for (let root = 0; root < n; root++) {
    if (order[root]) continue;
    const stack: { node: number; via: number; next: number }[] = [{ node: root, via: -1, next: 0 }];
    order[root] = low[root] = ++count;
    while (stack.length) {
      const top = stack[stack.length - 1];
      const around = map.at[top.node];
      if (top.next < around.length) {
        const s = around[top.next++];
        if (s === top.via) continue;
        const { a, b } = map.streets[s];
        const o = a === top.node ? b : a;
        if (order[o]) low[top.node] = Math.min(low[top.node], order[o]);
        else {
          order[o] = low[o] = ++count;
          stack.push({ node: o, via: s, next: 0 });
        }
      } else {
        stack.pop();
        const up = stack[stack.length - 1];
        if (!up) continue;
        low[up.node] = Math.min(low[up.node], low[top.node]);
        if (low[top.node] > order[up.node]) single[top.via] = 1;
      }
    }
  }
  const group = new Int32Array(n).fill(-1);
  const sizes: number[] = [];
  for (let i = 0; i < n; i++) {
    if (group[i] >= 0) continue;
    const id = sizes.length;
    const todo = [i];
    group[i] = id;
    let size = 0;
    while (todo.length) {
      const node = todo.pop()!;
      size++;
      for (const s of map.at[node]) {
        if (single[s]) continue;
        const { a, b } = map.streets[s];
        const o = a === node ? b : a;
        if (group[o] < 0) {
          group[o] = id;
          todo.push(o);
        }
      }
    }
    sizes.push(size);
  }
  return { group, main: sizes.indexOf(Math.max(...sizes.slice(0, 100000))) };
}
