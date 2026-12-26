import { fromMetres, toMetres, type Place } from './geo';

/** A drawing on paper: x to the right, y up, any size. */
export type Outline = { x: number; y: number }[];

const from = (text: string): Outline => text.trim().split(/\s+/).map((p) => ({ x: Number(p.split(',')[0]), y: Number(p.split(',')[1]) }));

function curve(count: number, at: (angle: number) => [number, number]): Outline {
  return Array.from({ length: count + 1 }, (_, i) => {
    const [x, y] = at((2 * Math.PI * i) / count);
    return { x, y };
  });
}

/** Add your own: a closed list of x,y points is all it takes. */
export const shapes: { id: string; name: string; outline: Outline }[] = [
  {
    id: 'heart',
    name: 'Heart',
    outline: curve(48, (a) => [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]),
  },
  {
    id: 'star',
    name: 'Star',
    outline: curve(10, (a) => {
      const r = Math.round((a / (2 * Math.PI)) * 10) % 2 ? 0.42 : 1;
      return [r * Math.sin(a), r * Math.cos(a)];
    }),
  },
  { id: 'fish', name: 'Fish', outline: from('0,3 2,5 5,6 8,5 11,3 14,6 14,0 11,3 8,1 5,0 2,1 0,3') },
  { id: 'cat', name: 'Cat', outline: from('0,3 0,10 3,8 7,8 10,10 10,3 7,0 3,0 0,3') },
  { id: 'house', name: 'House', outline: from('0,0 0,5 5,10 10,5 10,0 0,0') },
  { id: 'bolt', name: 'Lightning', outline: from('4,10 0,4 3,4 1,0 8,6 5,6 8,10 4,10') },
];

/** Letters in one stroke, on a grid 4 wide and 6 high. Two digits are one point. */
const LETTERS: Record<string, string> = {
  A: '00 26 33 13 33 40', B: '00 06 36 45 44 33 03 33 42 41 30 00 40', C: '00 06 46 06 00 40', D: '00 06 26 44 42 20 00 40',
  E: '00 03 33 03 06 46 06 00 40', F: '00 06 46 06 03 33', G: '00 06 46 06 00 40 43 23 43 40', H: '00 06 03 43 46 40',
  I: '20 26 20', J: '01 20 41 46', K: '00 06 03 46 03 40', L: '00 06 00 40', M: '00 06 23 46 40', N: '00 06 40 46',
  O: '00 06 46 40 00 40', P: '00 06 46 43 03 43', Q: '00 06 46 40 00 40 22 40', R: '00 06 46 43 03 40', S: '00 40 43 03 06 46',
  T: '20 26 06 46 26 20', U: '06 00 40 46', V: '06 20 46', W: '06 10 24 30 46', X: '00 46 23 06 40', Y: '20 23 06 23 46 23 20',
  Z: '06 46 00 40', 0: '00 06 46 40 00 40', 1: '20 26 20', 2: '06 46 43 03 00 40', 3: '00 40 43 13 43 46 06', 4: '06 03 43 46 40',
  5: '00 40 43 03 06 46', 6: '46 06 00 40 43 03', 7: '06 46 20', 8: '00 06 46 40 00 03 43 40', 9: '40 46 06 03 43 40',
  Æ: '00 26 23 13 23 43 23 26 46 26 20 40', Ø: '00 06 46 40 00 46 40', Å: '00 26 27 26 33 13 33 40',
};

export function wordOutline(word: string): Outline {
  let x = 0;
  const outline: Outline = [];
  for (const letter of word.toUpperCase()) {
    for (const p of LETTERS[letter]?.split(' ') ?? []) outline.push({ x: x + Number(p[0]), y: Number(p[1]) });
    x += 5.5;
  }
  return outline;
}

export function outlineLength(outline: Outline) {
  let sum = 0;
  for (let i = 1; i < outline.length; i++) sum += Math.hypot(outline[i].x - outline[i - 1].x, outline[i].y - outline[i - 1].y);
  return sum;
}

/** Puts a drawing on the map: around `centre`, with an outline of `lengthM` metres, turned by `degrees` clockwise. */
export function onMap(outline: Outline, centre: Place, lengthM: number, degrees = 0): Place[] {
  const size = lengthM / (outlineLength(outline) || 1);
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const a = (-degrees * Math.PI) / 180;
  return outline.map(({ x, y }) => {
    const dx = (x - cx) * size;
    const dy = (y - cy) * size;
    return fromMetres(centre, dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a));
  });
}

/** Makes a closed drawing begin at the point closest to you, so you have less far to walk to the start. */
export function startNear(line: Place[], you: Place): Place[] {
  const first = toMetres(line[line.length - 1], line[0]);
  if (Math.hypot(first.x, first.y) > 30) return line;
  const away = line.map((p) => {
    const m = toMetres(you, p);
    return Math.hypot(m.x, m.y);
  });
  const i = away.indexOf(Math.min(...away));
  return i === 0 || i === line.length - 1 ? line : [...line.slice(i, -1), ...line.slice(0, i + 1)];
}

/** Thins out a line drawn by finger and closes it when the ends nearly meet. */
export function tidy(line: Place[], everyM: number): Place[] {
  const kept: Place[] = [];
  for (const p of line) {
    const last = kept[kept.length - 1];
    const d = last ? toMetres(last, p) : null;
    if (!d || Math.hypot(d.x, d.y) >= everyM) kept.push(p);
  }
  if (kept.length > 3) {
    const { x, y } = toMetres(kept[0], kept[kept.length - 1]);
    if (Math.hypot(x, y) < everyM * 6) kept.push(kept[0]);
  }
  return kept;
}
