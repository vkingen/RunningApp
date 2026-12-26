import type { Place } from './geo';

/** Reads the map's own vector tiles, so the app knows the streets themselves and not only finished routes. */

export type TileFeature = { type: number; tags: Record<string, string | number | boolean>; lines: { x: number; y: number }[][] };
export type TileLayers = Record<string, { extent: number; features: TileFeature[] }>;

/** The compact number format vector tiles are written in. */
class Reader {
  at = 0;
  private view: DataView;
  constructor(readonly bytes: Uint8Array, readonly end = bytes.length) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  number() {
    let value = 0;
    let scale = 1;
    let byte: number;
    do {
      byte = this.bytes[this.at++];
      value += (byte & 127) * scale;
      scale *= 128;
    } while (byte >= 128);
    return value;
  }
  part() {
    const size = this.number();
    const part = new Reader(this.bytes.subarray(this.at, this.at + size));
    this.at += size;
    return part;
  }
  text() {
    const { bytes } = this.part();
    let escaped = '';
    for (const b of bytes) escaped += b < 128 && b !== 37 ? String.fromCharCode(b) : `%${b.toString(16).padStart(2, '0')}`;
    return decodeURIComponent(escaped);
  }
  float() {
    this.at += 4;
    return this.view.getFloat32(this.at - 4, true);
  }
  double() {
    this.at += 8;
    return this.view.getFloat64(this.at - 8, true);
  }
  skip(kind: number) {
    if (kind === 0) this.number();
    else if (kind === 1) this.at += 8;
    else if (kind === 2) this.part();
    else this.at += 4;
  }
  /** Calls `read` for every field; what it doesn't read is skipped. */
  fields(read: (field: number) => boolean | void) {
    while (this.at < this.end) {
      const key = this.number();
      if (read(key >> 3) !== true) this.skip(key & 7);
    }
  }
}

const zigzag = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);

/** Only the layers you ask for, because a whole tile is a lot of work for a phone. */
export function readTile(bytes: Uint8Array, wanted: string[]): TileLayers {
  const layers: TileLayers = {};
  const tile = new Reader(bytes);
  tile.fields((field) => {
    if (field !== 3) return;
    const layer = tile.part();
    let name = '';
    let extent = 4096;
    const keys: string[] = [];
    const values: (string | number | boolean)[] = [];
    const raw: Reader[] = [];
    layer.fields((f) => {
      if (f === 1) name = layer.text();
      else if (f === 2) raw.push(layer.part());
      else if (f === 3) keys.push(layer.text());
      else if (f === 4) values.push(readValue(layer.part()));
      else if (f === 5) extent = layer.number();
      else return;
      return true;
    });
    if (wanted.includes(name)) layers[name] = { extent, features: raw.map((r) => readFeature(r, keys, values)) };
    return true;
  });
  return layers;
}

function readValue(r: Reader) {
  let value: string | number | boolean = '';
  r.fields((f) => {
    if (f === 1) value = r.text();
    else if (f === 2) value = r.float();
    else if (f === 3) value = r.double();
    else if (f === 4 || f === 5) value = r.number();
    else if (f === 6) value = zigzag(r.number());
    else if (f === 7) value = r.number() === 1;
    else return;
    return true;
  });
  return value;
}

function readFeature(r: Reader, keys: string[], values: (string | number | boolean)[]): TileFeature {
  const feature: TileFeature = { type: 0, tags: {}, lines: [] };
  r.fields((f) => {
    if (f === 2) {
      const tags = r.part();
      while (tags.at < tags.end) feature.tags[keys[tags.number()]] = values[tags.number()];
    } else if (f === 3) feature.type = r.number();
    else if (f === 4) {
      const g = r.part();
      let [x, y] = [0, 0];
      while (g.at < g.end) {
        const command = g.number();
        for (let n = command >> 3; n > 0 && (command & 7) !== 7; n--) {
          x += zigzag(g.number());
          y += zigzag(g.number());
          if ((command & 7) === 1) feature.lines.push([]);
          feature.lines[feature.lines.length - 1].push({ x, y });
        }
      }
    } else return;
    return true;
  });
  return feature;
}

export const TILE_ZOOM = 14;
const COUNT = 2 ** TILE_ZOOM;

/** Where a place falls among the tiles, as decimal column and row. */
export function toTile(p: Place) {
  const lat = (p.lat * Math.PI) / 180;
  return { x: ((p.lon + 180) / 360) * COUNT, y: ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * COUNT };
}

export function fromTile(x: number, y: number): Place {
  return { lon: (x / COUNT) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / COUNT))) * 180) / Math.PI };
}
