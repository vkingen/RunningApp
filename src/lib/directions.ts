import { lengths, placeAt, toMetres, type Place } from './geo';
import type { Step } from './pathfinder';
import type { Plan, Turn } from './plan';
import type { StreetMap } from './streets';

/** A bigger bend than this at a junction is worth saying (degrees). */
const TURN = 40;
/** Turns closer together than this are said in one go (metres). */
const TOGETHER_M = 25;
/** How far to look before and after a junction to see which way you really go (metres). */
const LOOK_M = 22;

/** Where a route goes, with the street name of each piece, so it can also be run the other way round. */
export function lineOf(map: StreetMap, steps: Step[]) {
  const line: Place[] = [];
  const names: string[] = [];
  /** Numbers of the points where there is something to choose */
  const junctions: number[] = [];
  for (const { street, forward } of steps) {
    const s = map.streets[street];
    const part = forward ? s.line : [...s.line].reverse();
    if (!line.length) line.push(part[0]);
    else if (map.at[forward ? s.a : s.b].length > 2) junctions.push(line.length - 1);
    for (const p of part.slice(1)) {
      line.push(p);
      names.push(s.name);
    }
  }
  return { line, names, junctions };
}

/** The direction of the line over the next (or last) metres, so a small kink or a crossing isn't a turn. */
function heading(line: Place[], along: number[], i: number, by: 1 | -1) {
  const there = placeAt(line, along, along[i] + by * LOOK_M);
  const { x, y } = by > 0 ? toMetres(line[i], there) : toMetres(there, line[i]);
  return Math.atan2(x, y);
}

/** Works out what to say on the way. Junctions right after each other, like both sides of a crossing, count as one. */
export function turnsOn(line: Place[], names: string[], junctions: number[]): Turn[] {
  const along = lengths(line);
  const total = along[along.length - 1];
  const turns: Turn[] = [];
  const inside = junctions.filter((i) => along[i] > 5 && along[i] < total - 5);
  for (let j = 0; j < inside.length; j++) {
    const first = inside[j];
    if (!bends(line, along, first)) continue;
    let last = first;
    while (inside[j + 1] !== undefined && along[inside[j + 1]] - along[last] < TOGETHER_M) last = inside[++j];
    const angle = ((((heading(line, along, last, 1) - heading(line, along, first, -1)) * 180) / Math.PI + 540) % 360) - 180;
    if (Math.abs(angle) < TURN) continue;
    // The name of the street you end up on, once past the crossing itself
    let k = last;
    while (k < names.length - 1 && along[k + 1] - along[last] < LOOK_M) k++;
    const name = names[k];
    const before = names[Math.max(0, first - 1)];
    const how = Math.abs(angle) > 155 ? 'Turn around' : `Turn ${Math.abs(angle) > 120 ? 'sharp ' : ''}${angle > 0 ? 'right' : 'left'}`;
    turns.push({ at: along[first], text: `${how}${name && name !== before ? ` onto ${name}` : ''}.` });
  }
  return turns;
}

function bends(line: Place[], along: number[], i: number) {
  const angle = ((((heading(line, along, i, 1) - heading(line, along, i, -1)) * 180) / Math.PI + 540) % 360) - 180;
  return Math.abs(angle) > 25;
}

export function planOf(map: StreetMap, steps: Step[], name: string, kind: Plan['kind']): Plan {
  const { line, names, junctions } = lineOf(map, steps);
  return { name, kind, line, lengthM: lengths(line)[line.length - 1], turns: turnsOn(line, names, junctions), names, junctions };
}

/** The same loop the other way round. Only possible when the street names are known. */
export function reversed(plan: Plan): Plan | null {
  if (!plan.names || !plan.junctions) return null;
  const line = [...plan.line].reverse();
  const names = [...plan.names].reverse();
  const junctions = plan.junctions.map((i) => line.length - 1 - i).reverse();
  return { ...plan, line, names, junctions, turns: turnsOn(line, names, junctions) };
}

/** Whether a round trip goes with the clock, seen from above. */
export function clockwise(line: Place[]) {
  let area = 0;
  for (let i = 1; i < line.length; i++) {
    const a = toMetres(line[0], line[i - 1]);
    const b = toMetres(line[0], line[i]);
    area += a.x * b.y - b.x * a.y;
  }
  return area < 0;
}
