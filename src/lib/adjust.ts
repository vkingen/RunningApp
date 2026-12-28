import { distance, lengths, nearest, type Place } from './geo';
import { feel, Pathfinder, type Step } from './pathfinder';
import type { StreetMap } from './streets';

/** Taking more of the route away than this for one road is never a small correction (metres). */
const MOST_REPLACED = 1500;
/** A side trip there and back up to this long is left out when you tap it. Longer ones, like the arm of an E, go round. */
const SIDE_TRIP_M = 350;
/** A finger is about this wide on the map (metres). */
const TOUCH_M = 45;

export type Change = { steps: Step[]; did: 'added' | 'avoided'; street: string };

/**
 * Corrects a route one road at a time. Tap a road that isn't on the route and the route goes along it. Tap one
 * that is, and the route finds another way round it.
 */
export class Adjuster {
  private paths: Pathfinder;

  constructor(private map: StreetMap, origin: Place) {
    this.paths = new Pathfinder(map, origin);
  }

  /** The streets a route follows, or null when they aren't the same any more, for example after a map update. */
  stepsOf(line: Place[]): Step[] | null {
    const { streets, at, nodes } = this.map;
    let node = this.paths.nearest(line[0]);
    if (node < 0 || distance(nodes[node], line[0]) > 2) return null;
    const steps: Step[] = [];
    let i = 0;
    while (i < line.length - 1) {
      let best: { step: Step; end: number } | null = null;
      for (const s of at[node]) {
        const street = streets[s];
        for (const forward of street.a === street.b ? [true, false] : [street.a === node]) {
          const part = forward ? street.line : [...street.line].reverse();
          const fits = i + part.length <= line.length && part.every((p, k) => distance(p, line[i + k]) < 2);
          if (fits && (!best || i + part.length - 1 > best.end)) best = { step: { street: s, forward }, end: i + part.length - 1 };
        }
      }
      if (!best || best.end === i) return null;
      steps.push(best.step);
      node = this.endOf(best.step);
      i = best.end;
    }
    return steps;
  }

  /** What a tap on the map does. Null when there is no road there; a text when it can't be done. */
  tap(steps: Step[], p: Place): Change | string | null {
    const street = this.streetAt(p, new Set(steps.map((s) => s.street)));
    if (street === null) return null;
    const name = this.map.streets[street].name;
    if (steps.some((s) => s.street === street)) {
      const next = this.avoid(steps, street);
      return next ? { steps: next, did: 'avoided', street: name } : 'There is no other way round that road.';
    }
    const next = this.include(steps, street);
    return next ? { steps: next, did: 'added', street: name } : 'That road is too far from the route.';
  }

  /** The road under a finger. The route itself wins from a path right beside it. */
  private streetAt(p: Place, used: Set<number>) {
    let best: number | null = null;
    let least = TOUCH_M;
    this.map.streets.forEach((s, i) => {
      // Cheap first: most streets are far away.
      if (distance(s.line[0], p) > s.m + TOUCH_M) return;
      const off = nearest(s.line, lengths(s.line), p).off + (used.has(i) ? 0 : 6) + (s.kind === 'path' || s.kind === 'service' ? 4 : 0);
      if (off < least) {
        least = off;
        best = i;
      }
    });
    return best;
  }

  /** The whole road between two real crossings. Side paths and driveways cut a street into very short pieces. */
  private block(street: number): Step[] {
    const { streets, at } = this.map;
    const main = (s: number) => streets[s].kind === 'street' || streets[s].kind === 'busy';
    const same = main(street) ? main : () => true;
    const block: Step[] = [{ street, forward: true }];
    let m = streets[street].m;
    for (const forward of [true, false]) {
      for (;;) {
        const edge = forward ? block[block.length - 1] : block[0];
        const node = forward ? this.endOf(edge) : this.startOf(edge);
        const others = at[node].filter((s) => s !== edge.street && same(s));
        if (others.length !== 1 || block.some((b) => b.street === others[0]) || m + streets[others[0]].m > 500) break;
        const s = others[0];
        m += streets[s].m;
        if (forward) block.push({ street: s, forward: streets[s].a === node });
        else block.unshift({ street: s, forward: streets[s].b === node });
      }
    }
    return block;
  }

  /** Swaps the piece of the route that lies closest for a way along this road. */
  private include(route: Step[], street: number): Step[] | null {
    const { streets } = this.map;
    const block = this.block(street);
    const { steps, home } = this.turnAway(route, block);
    const used = new Set(steps.map((s) => s.street));
    const inBlock = new Set(block.map((b) => b.street));
    const price = (s: number) => (inBlock.has(s) ? Infinity : feel(streets[s], false) * (used.has(s) ? 1.6 : 1));
    const nodes = [this.startOf(steps[0]), ...steps.map((s) => this.endOf(s))];
    const along = [0];
    for (const s of steps) along.push(along[along.length - 1] + streets[s.street].m);
    const targets = new Set(nodes);
    const ends = [this.startOf(block[0]), this.endOf(block[block.length - 1])];
    const reach = ends.map((e) => this.paths.reach(e, targets, price, 2500));

    let best: { i: number; j: number; turned: boolean } | null = null;
    let least = Infinity;
    for (const turned of [false, true]) {
      const [into, out] = turned ? [reach[1], reach[0]] : reach;
      for (let i = 0; i < nodes.length; i++) {
        const a = into.get(nodes[i]);
        if (a === undefined) continue;
        for (let j = i; j < nodes.length && along[j] - along[i] <= MOST_REPLACED; j++) {
          const b = out.get(nodes[j]);
          if (b === undefined) continue;
          // Both the new bit and the bit that goes count, so the change stays as small as it can be.
          const cost = a + b + 0.7 * (along[j] - along[i]) + (i === j ? 60 : 0);
          if (cost < least) {
            least = cost;
            best = { i, j, turned };
          }
        }
      }
    }
    if (!best) return null;
    const middle = best.turned ? block.map(flip).reverse() : block;
    const before = this.paths.way(nodes[best.i], this.startOf(middle[0]), price);
    const after = this.paths.way(this.endOf(middle[middle.length - 1]), nodes[best.j], price);
    if (!before || !after) return null;
    return home(this.join(steps.slice(0, best.i), [...before, ...middle, ...after], steps.slice(best.j), inBlock));
  }

  private avoid(route: Step[], street: number): Step[] | null {
    let steps: Step[] | null = route;
    // The route may use the road more than once.
    for (let n = 0; n < 4 && steps?.some((s) => s.street === street); n++) steps = this.avoidOnce(steps, street);
    return steps;
  }

  private avoidOnce(route: Step[], street: number): Step[] | null {
    const { streets } = this.map;
    // Not further than the route itself follows the road.
    const block = new Set(this.block(street).map((b) => b.street));
    const { steps, home } = this.turnAway(route, [{ street, forward: true }], true);
    const first = steps.findIndex((s) => s.street === street);
    const again = steps.findIndex((s, i) => i > first && s.street === street && s.forward !== steps[first].forward);
    const used = new Set(steps.map((s) => s.street));

    let from = first;
    let to = first;
    if (again > 0) {
      // There and back: leave out the whole side trip, whichever half that is.
      const m = (list: Step[]) => list.reduce((sum, s) => sum + streets[s.street].m, 0);
      const inside = steps.slice(first, again + 1);
      const rest = [...steps.slice(0, first), ...steps.slice(again + 1)];
      if (rest.length && m(inside) <= Math.min(SIDE_TRIP_M, m(rest))) return home(this.join(steps.slice(0, first), [], steps.slice(again + 1)));
    }
    while (from > 0 && block.has(steps[from - 1].street)) from--;
    while (to < steps.length - 1 && block.has(steps[to + 1].street)) to++;
    const price = (s: number) => (block.has(s) ? Infinity : feel(streets[s], false) * (used.has(s) ? 1.6 : 1));
    const way = this.paths.way(this.startOf(steps[from]), this.endOf(steps[to]), price);
    return way && home(this.join(steps.slice(0, from), way, steps.slice(to + 1)));
  }

  /**
   * A round trip has no real beginning. Starting it far from the road that changes means the change never
   * falls across the start. `home` puts the start back.
   */
  private turnAway(steps: Step[], near: Step[], byStreet = false) {
    const { nodes, streets } = this.map;
    const start = this.startOf(steps[0]);
    if (start !== this.endOf(steps[steps.length - 1])) return { steps, home: (s: Step[]) => s };
    const goal = nodes[this.startOf(near[0])];
    let at = 0;
    if (byStreet) at = (steps.findIndex((s) => s.street === near[0].street) + Math.floor(steps.length / 2)) % steps.length;
    else {
      let most = -1;
      steps.forEach((s, i) => {
        const d = distance(nodes[this.startOf(s)], goal);
        if (d > most) {
          most = d;
          at = i;
        }
      });
    }
    const home = (changed: Step[]) => {
      if (!changed.length) return changed;
      let best = 0;
      let least = Infinity;
      changed.forEach((s, i) => {
        const d = distance(nodes[this.startOf(s)], nodes[start]);
        if (d < least) {
          least = d;
          best = i;
        }
      });
      return streets.length ? [...changed.slice(best), ...changed.slice(0, best)] : changed;
    };
    return { steps: [...steps.slice(at), ...steps.slice(0, at)], home };
  }

  /** Puts the pieces together, without going in and straight back out where they meet. */
  private join(before: Step[], middle: Step[], after: Step[], keep = new Set<number>()) {
    const result: Step[] = [];
    [before, middle, after].forEach((part, n) => {
      // With nothing in between, the tip of a road there and back was taken off. The rest of it stays.
      let touching = n > 0 && middle.length > 0;
      for (const step of part) {
        const last = result[result.length - 1];
        if (touching && last && last.street === step.street && last.forward !== step.forward && !keep.has(step.street)) result.pop();
        else {
          touching = false;
          result.push(step);
        }
      }
    });
    return result;
  }

  private startOf = ({ street, forward }: Step) => (forward ? this.map.streets[street].a : this.map.streets[street].b);
  private endOf = ({ street, forward }: Step) => (forward ? this.map.streets[street].b : this.map.streets[street].a);
}

const flip = ({ street, forward }: Step): Step => ({ street, forward: !forward });
