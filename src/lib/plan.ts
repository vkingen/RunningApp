import { decodeLine, distance, lengths, toMetres, type Place } from './geo';

export type Turn = {
  /** Metres from the start of the route */
  at: number;
  /** Shown and spoken, for example "Turn left onto Sølvgade." */
  text: string;
};

/** A route to run. */
export type Plan = {
  name: string;
  /** A route to somewhere finds a new way when you leave it. The others lead you back to the line. */
  kind: 'to' | 'loop' | 'drawing' | 'run';
  line: Place[];
  lengthM: number;
  turns: Turn[];
  /** Street name of each piece of the line, and the points that are junctions. Needed to turn the route round. */
  names?: string[];
  junctions?: number[];
};

export type Trip = {
  legs: {
    shape: string;
    maneuvers?: { type: number; street_names?: string[]; instruction: string; verbal_pre_transition_instruction?: string; begin_shape_index: number }[];
  }[];
};

/** Starts and arrivals; the app has its own words for those. */
const NOT_TURNS = new Set([0, 1, 2, 3, 4, 5, 6]);
/** Straight on, or a street that only changes its name */
const NO_NEED = new Set([7, 8]);
/** Turns closer together than this are said in one go. */
const TOGETHER_M = 15;

type Mark = { index: number; text: string };
/** Out-and-back bits up to this long are cut from round trips and drawings. */
const DETOUR_M = 160;

/**
 * A round trip passes some places on its way, and those can lie in a side street. The service then sends you
 * in, round, and out again the same way. This cuts those bits out and works out the turn that is left.
 */
export function withoutDetours(line: Place[], marks: Mark[], streets: string[]) {
  const same = (a: Place, b: Place) => distance(a, b) < 1.5;
  /** The points that stay, by their number in the original line. */
  let kept = line.map((_, i) => i).filter((i) => i === 0 || !same(line[i], line[i - 1]));
  const joints = new Set<number>();
  for (let i = 1; i < kept.length - 1; ) {
    let k = 0;
    let length = 0;
    while (i - k - 1 >= 0 && i + k + 1 < kept.length && same(line[kept[i - k - 1]], line[kept[i + k + 1]])) {
      length += distance(line[kept[i - k]], line[kept[i - k - 1]]);
      k++;
    }
    if (k === 0 || length > DETOUR_M) {
      i++;
      continue;
    }
    joints.delete(kept[i - k]);
    joints.add(kept[i + k]);
    kept = [...kept.slice(0, i - k), ...kept.slice(i + k)];
    // Cutting one bit can bring two halves of another together.
    i = Math.max(1, i - k);
  }
  const place = new Map(kept.map((original, i) => [original, i]));
  const result: Mark[] = marks.filter((m) => place.has(m.index) && !joints.has(m.index)).map((m) => ({ ...m, index: place.get(m.index)! }));
  for (const joint of joints) {
    const i = place.get(joint)!;
    if (i === 0 || i === kept.length - 1) continue;
    const before = toMetres(line[kept[i - 1]], line[joint]);
    const after = toMetres(line[joint], line[kept[i + 1]]);
    const angle = Math.atan2(before.x * after.y - before.y * after.x, before.x * after.x + before.y * after.y) * (180 / Math.PI);
    if (Math.abs(angle) < 35) continue;
    const street = streets[joint];
    result.push({ index: i, text: `Turn ${angle > 0 ? 'left' : 'right'}${street ? ` onto ${street}` : ''}.` });
  }
  return { line: kept.map((i) => line[i]), marks: result.sort((a, b) => a.index - b.index) };
}

/** Turns an answer from the route service into a plan. */
export function planFrom(trip: Trip, name: string, kind: Plan['kind']): Plan {
  let line: Place[] = [];
  let marks: Mark[] = [];
  const streets: string[] = [];
  for (const leg of trip.legs) {
    const shape = decodeLine(leg.shape);
    const offset = Math.max(0, line.length - 1);
    line.push(...(line.length ? shape.slice(1) : shape));
    for (const m of leg.maneuvers ?? []) {
      streets[offset + m.begin_shape_index] = m.street_names?.[0] ?? '';
      if (NOT_TURNS.has(m.type) || NO_NEED.has(m.type)) continue;
      marks.push({ index: offset + m.begin_shape_index, text: m.verbal_pre_transition_instruction ?? m.instruction });
    }
  }
  if (kind === 'loop' || kind === 'drawing') ({ line, marks } = withoutDetours(line, marks, streets));
  const along = lengths(line);
  const turns: Turn[] = [];
  let last = -Infinity;
  let skipped = false;
  for (const { index, text } of marks) {
    const at = along[index];
    // The service already adds "Then turn right" to a turn when the next one follows at once.
    skipped = !skipped && at - last <= TOGETHER_M && turns[turns.length - 1].text.includes(', then ');
    if (!skipped) turns.push({ at, text: text.replace(/\. Then ([A-Z])/g, (_, letter) => `, then ${letter.toLowerCase()}`) });
    last = at;
  }
  return { name, kind, line, lengthM: along[along.length - 1], turns };
}
