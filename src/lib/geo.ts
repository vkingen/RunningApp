export type Place = { lat: number; lon: number };
/** West, south, east, north */
export type Bounds = [number, number, number, number];

const EARTH_M = 6371008.8;
const RAD = Math.PI / 180;

/** Metres east and north of a place. Accurate enough within a city or two. */
export function toMetres(origin: Place, p: Place) {
  return {
    x: (p.lon - origin.lon) * RAD * EARTH_M * Math.cos(origin.lat * RAD),
    y: (p.lat - origin.lat) * RAD * EARTH_M,
  };
}

export function fromMetres(origin: Place, x: number, y: number): Place {
  return { lat: origin.lat + y / (RAD * EARTH_M), lon: origin.lon + x / (RAD * EARTH_M * Math.cos(origin.lat * RAD)) };
}

export function distance(a: Place, b: Place) {
  const { x, y } = toMetres(a, b);
  return Math.hypot(x, y);
}

/** Metres from the start of the line to each of its points. */
export function lengths(line: Place[]) {
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + distance(line[i - 1], line[i]));
  return along;
}

/** The place `metres` along the line. */
export function placeAt(line: Place[], along: number[], metres: number): Place {
  let i = 1;
  while (i < line.length - 1 && along[i] < metres) i++;
  const a = line[i - 1];
  const b = line[i] ?? a;
  const part = Math.min(1, Math.max(0, (metres - along[i - 1]) / (along[i] - along[i - 1] || 1)));
  return { lat: a.lat + (b.lat - a.lat) * part, lon: a.lon + (b.lon - a.lon) * part };
}

/** The closest spot on the piece of the line between `from` and `to` metres. */
export function nearest(line: Place[], along: number[], p: Place, from = 0, to = Infinity) {
  let best = { off: Infinity, along: from };
  for (let i = 1; i < line.length; i++) {
    if (along[i] < from || along[i - 1] > to) continue;
    const a = toMetres(p, line[i - 1]);
    const b = toMetres(p, line[i]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const part = Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(a.x + dx * part, a.y + dy * part);
    if (off < best.off) best = { off, along: along[i - 1] + (along[i] - along[i - 1]) * part };
  }
  return best;
}

/** `count` places spread evenly over the line, first and last included. */
export function spread(line: Place[], count: number) {
  const along = lengths(line);
  const total = along[along.length - 1];
  return Array.from({ length: count }, (_, i) => placeAt(line, along, (total * i) / (count - 1)));
}

export function boundsAround(places: Place[], minimumM = 200): Bounds {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of places) {
    w = Math.min(w, p.lon);
    e = Math.max(e, p.lon);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  const corner = fromMetres({ lat: s, lon: w }, minimumM, minimumM);
  const x = Math.max(0, corner.lon - w - (e - w)) / 2;
  const y = Math.max(0, corner.lat - s - (n - s)) / 2;
  return [w - x, s - y, e + x, n + y];
}

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

/** Where a finger is on the map. `x` and `y` go from 0 to 1, from the top left corner. */
export function screenToPlace([w, s, e, n]: Bounds, x: number, y: number): Place {
  const top = mercator(n);
  const m = top + (mercator(s) - top) * y;
  return { lon: w + (e - w) * x, lat: (2 * Math.atan(Math.exp(m)) - Math.PI / 2) / RAD };
}

/** Unpacks the compact way route services write a line (six decimals). */
export function decodeLine(text: string): Place[] {
  const line: Place[] = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const next = () => {
    let shift = 0;
    let value = 0;
    let byte: number;
    do {
      byte = text.charCodeAt(i++) - 63;
      value |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < text.length) {
    lat += next();
    lon += next();
    line.push({ lat: lat / 1e6, lon: lon / 1e6 });
  }
  return line;
}

/** Nothing yet. An empty line isn't valid map data, and some phones then ignore the real line that follows. */
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

export function toLine(places: Place[]): GeoJSON.GeoJSON {
  if (places.length < 2) return EMPTY;
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: places.map((p) => [p.lon, p.lat]) } };
}

export function toDots(places: Place[]): GeoJSON.GeoJSON {
  if (!places.length) return EMPTY;
  return { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: places.map((p) => [p.lon, p.lat]) } };
}

/** Small arrow heads along a route, so you can see which way round it goes. */
export function toArrows(line: Place[]): GeoJSON.GeoJSON {
  if (line.length < 2) return EMPTY;
  const along = lengths(line);
  const total = along[along.length - 1];
  const [w, s, e, n] = boundsAround(line);
  const size = distance({ lat: s, lon: w }, { lat: n, lon: e }) / 45;
  const count = Math.max(2, Math.min(12, Math.round(total / 600)));
  const arrows: [number, number][][] = [];
  for (let i = 0; i < count; i++) {
    const m = (total * (i + 0.5)) / count;
    const tip = placeAt(line, along, m);
    const back = toMetres(placeAt(line, along, Math.max(0, m - size)), tip);
    const angle = Math.atan2(back.y, back.x);
    const wing = (turn: number): [number, number] => {
      const p = fromMetres(tip, -size * Math.cos(angle + turn), -size * Math.sin(angle + turn));
      return [p.lon, p.lat];
    };
    arrows.push([wing(0.6), [tip.lon, tip.lat], wing(-0.6)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: arrows } };
}

/** Leaves out the first and last stretch of a line, until it's really that far from its start and end. */
export function withoutEnds<T extends Place>(line: T[], metres: number): T[] {
  const along = lengths(line);
  const total = along[along.length - 1] ?? 0;
  if (total <= metres * 3) return [];
  const [first, last] = [line[0], line[line.length - 1]];
  let from = along.findIndex((a) => a >= metres);
  let to = along.findLastIndex((a) => a <= total - metres);
  // A run often wanders near home for longer than that.
  while (from < to && distance(line[from], first) < metres) from++;
  while (to > from && distance(line[to], last) < metres) to--;
  return to > from ? line.slice(from, to + 1) : [];
}
