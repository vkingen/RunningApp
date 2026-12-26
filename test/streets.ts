import { fromMetres, toMetres, type Place } from '../src/lib/geo';
import { toTile } from '../src/lib/tiles';

/** A pretend city of straight streets every 120 metres, answering like the real route service. */
const CITY: Place = { lat: 55.68, lon: 12.55 };
const BLOCK = 120;

export function encodeLine(line: Place[]) {
  let text = '';
  let [lat, lon] = [0, 0];
  const put = (n: number) => {
    let v = n < 0 ? ~(n << 1) : n << 1;
    while (v >= 32) {
      text += String.fromCharCode((32 | (v & 31)) + 63);
      v >>= 5;
    }
    text += String.fromCharCode(v + 63);
  };
  for (const p of line) {
    const [a, b] = [Math.round(p.lat * 1e6), Math.round(p.lon * 1e6)];
    put(a - lat);
    put(b - lon);
    [lat, lon] = [a, b];
  }
  return text;
}

type Spot = { x: number; y: number };

/** From corner to corner, sideways or up first depending on which is further. */
function walk(a: Spot, b: Spot) {
  const path = [a];
  let { x, y } = a;
  while (x !== b.x || y !== b.y) {
    if (Math.abs(b.x - x) >= Math.abs(b.y - y)) x += Math.sign(b.x - x);
    else y += Math.sign(b.y - y);
    path.push({ x, y });
  }
  return path;
}

export function answer(question: { locations: { lat: number; lon: number; type: string }[] }) {
  const corners = question.locations.map((p) => {
    const m = toMetres(CITY, p);
    return { x: Math.round(m.x / BLOCK), y: Math.round(m.y / BLOCK), type: p.type };
  });
  const legs: any[] = [];
  let path: Spot[] = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    path.push(...walk(corners[i - 1], corners[i]).slice(1));
    if (corners[i].type !== 'break') continue;
    const places = path.map((s) => fromMetres(CITY, s.x * BLOCK, s.y * BLOCK));
    const maneuvers: any[] = [{ type: 1, instruction: 'Walk.', begin_shape_index: 0 }];
    for (let k = 1; k < path.length - 1; k++) {
      const [ax, ay] = [path[k].x - path[k - 1].x, path[k].y - path[k - 1].y];
      const [bx, by] = [path[k + 1].x - path[k].x, path[k + 1].y - path[k].y];
      const side = ax * by - ay * bx;
      if (side === 0 && ax * bx + ay * by >= 0) continue;
      const street = bx ? `Row ${path[k].y}` : `Line ${path[k].x}`;
      const text = side === 0 ? `Make a U-turn onto ${street}.` : `Turn ${side > 0 ? 'left' : 'right'} onto ${street}.`;
      maneuvers.push({ type: side === 0 ? 12 : side > 0 ? 15 : 10, instruction: text, street_names: [street], begin_shape_index: k });
    }
    maneuvers.push({ type: 4, instruction: 'You have arrived.', begin_shape_index: path.length - 1 });
    legs.push({ shape: encodeLine(places), maneuvers });
    path = [corners[i]];
  }
  return { trip: { legs } };
}

// The same city as map tiles

const bytesOf = (n: number) => {
  const out: number[] = [];
  while (n > 127) {
    out.push((n % 128) + 128);
    n = Math.floor(n / 128);
  }
  return [...out, n];
};
const field = (id: number, content: number[]) => [...bytesOf(id * 8 + 2), ...bytesOf(content.length), ...content];
const text = (s: string) => [...new TextEncoder().encode(s)];
const zigzag = (n: number) => (n < 0 ? -2 * n - 1 : 2 * n);

type Drawn = { tags: Record<string, string>; from: { x: number; y: number }; to: { x: number; y: number } };

function layer(name: string, lines: Drawn[]) {
  const keys = [...new Set(lines.flatMap((l) => Object.keys(l.tags)))];
  const values = [...new Set(lines.flatMap((l) => Object.values(l.tags)))];
  return field(3, [
    ...bytesOf(15 * 8), 2,
    ...field(1, text(name)),
    ...lines.flatMap(({ tags, from, to }) =>
      field(2, [
        ...field(2, Object.entries(tags).flatMap(([k, v]) => [...bytesOf(keys.indexOf(k)), ...bytesOf(values.indexOf(v))])),
        ...bytesOf(3 * 8), 2,
        ...field(4, [9, zigzag(from.x), zigzag(from.y), 10, zigzag(to.x - from.x), zigzag(to.y - from.y)].flatMap(bytesOf)),
      ]),
    ),
    ...keys.flatMap((k) => field(3, text(k))),
    ...values.flatMap((v) => field(4, field(1, text(v)))),
    ...bytesOf(5 * 8), ...bytesOf(4096),
  ]);
}

/** Streets every 120 metres, up to 6 km from the middle. One long tunnel crosses them all without a junction. */
export function cityTile(x: number, y: number) {
  const corner = (p: Place) => {
    const t = toTile(p);
    return { x: Math.round((t.x - x) * 4096), y: Math.round((t.y - y) * 4096) };
  };
  const lines: Drawn[] = [];
  const at = (px: number, py: number) => corner(fromMetres(CITY, px, py));
  for (let i = -50; i <= 50; i++) {
    const m = i * BLOCK;
    lines.push({ tags: { class: 'minor', name: `Row ${i}` }, from: at(-6000, m), to: at(6000, m) });
    lines.push({ tags: { class: 'minor', name: `Line ${i}` }, from: at(m, -6000), to: at(m, 6000) });
  }
  // Only what this tile can see, with some overlap, like real ones
  const seen = lines.flatMap((l) => {
    const flat = l.from.y === l.to.y;
    const c = flat ? l.from.y : l.from.x;
    if (c < -64 || c > 4160) return [];
    const [a, b] = flat ? [l.from.x, l.to.x].sort((p, q) => p - q) : [l.from.y, l.to.y].sort((p, q) => p - q);
    const [lo, hi] = [Math.max(a, -64), Math.min(b, 4160)];
    return lo >= hi ? [] : [{ tags: l.tags, from: flat ? { x: lo, y: c } : { x: c, y: lo }, to: flat ? { x: hi, y: c } : { x: c, y: hi } }];
  });
  const rail = { class: 'rail' };
  const tunnel = { class: 'path', subclass: 'footway', brunnel: 'tunnel' };
  const roads = seen.map((l) => ({ ...l, tags: { class: l.tags.class } }));
  return new Uint8Array([
    ...layer('transportation', [
      ...roads,
      { tags: rail, from: { x: 0, y: 0 }, to: { x: 4096, y: 4096 } },
      { tags: tunnel, from: { x: 300, y: 700 }, to: { x: 3700, y: 2100 } },
    ]),
    ...layer('transportation_name', seen),
  ]);
}

/** Answers the app's questions about tiles. */
export function tileAnswer(address: string) {
  if (address.endsWith('/planet')) {
    const body = new TextEncoder().encode(JSON.stringify({ tiles: ['https://tiles.test/{z}/{x}/{y}.pbf'] }));
    return { ok: true, status: 200, arrayBuffer: async () => body.buffer };
  }
  const [, x, y] = address.match(/tiles\.test\/14\/(\d+)\/(\d+)/)!;
  return { ok: true, status: 200, arrayBuffer: async () => cityTile(Number(x), Number(y)).buffer };
}
