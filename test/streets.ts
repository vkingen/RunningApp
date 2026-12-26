import { fromMetres, toMetres, type Place } from '../src/lib/geo';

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
