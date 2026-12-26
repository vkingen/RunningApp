import { config } from './config';
import { fromMetres, type Place } from './lib/geo';
import { smoothly } from './lib/slices';
import { readStreets, type StreetMap, type Tile } from './lib/streets';
import { TILE_ZOOM, toTile } from './lib/tiles';

/** Downloads the streets around you, from the same tiles the map is drawn with. */

const kept = new Map<string, Uint8Array>();
let address: string | null = null;
let last: { key: string; map: StreetMap } | null = null;
/** Enough for a half marathon. More would take a phone too long. */
const MOST = 90;
const KEEP = 150;

// A browser sends its own name and would refuse the request over this one.
const HEADERS: Record<string, string> = typeof document === 'undefined' ? { 'User-Agent': config.appName } : {};

async function get(url: string) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20_000);
  try {
    const answer = await fetch(url, { headers: HEADERS, signal: stop.signal });
    // A tile without anything in it, like open sea
    if (answer.status === 204 || answer.status === 404) return new Uint8Array();
    if (!answer.ok) throw new Error(String(answer.status));
    return new Uint8Array(await answer.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

/** The address changes with every weekly update of the map, so it is looked up first. */
async function tileAddress() {
  if (address) return address;
  const bytes = await get(config.streetTiles);
  const { tiles } = JSON.parse(String.fromCharCode(...bytes.filter((b) => b < 128)));
  return (address = tiles[0] as string);
}

async function tile(x: number, y: number): Promise<Tile> {
  const key = `${x}/${y}`;
  let bytes = kept.get(key);
  if (!bytes) {
    const url = (await tileAddress()).replace('{z}', String(TILE_ZOOM)).replace('{x}', String(x)).replace('{y}', String(y));
    bytes = await get(url);
    kept.set(key, bytes);
    if (kept.size > KEEP) kept.delete(kept.keys().next().value!);
  }
  return { x, y, bytes };
}

/** All streets within `aroundM` of the places. */
export async function streetsNear(places: Place[], aroundM: number, wanted: () => boolean, say: (text: string) => void): Promise<StreetMap> {
  const keys = new Set<string>();
  for (const p of places) {
    const a = toTile(fromMetres(p, -aroundM, aroundM));
    const b = toTile(fromMetres(p, aroundM, -aroundM));
    for (let x = Math.floor(a.x); x <= Math.floor(b.x); x++) for (let y = Math.floor(a.y); y <= Math.floor(b.y); y++) keys.add(`${x}/${y}`);
  }
  const key = [...keys].sort().join();
  if (last?.key === key) return last.map;
  if (keys.size > MOST) throw new Error('That area is too big for the phone. Choose a shorter distance.');
  const todo = [...keys].map((k) => k.split('/').map(Number));
  const tiles: Tile[] = [];
  say('Getting the streets…');
  const fetchSome = async () => {
    for (let next = todo.pop(); next && wanted(); next = todo.pop()) tiles.push(await tile(next[0], next[1]));
  };
  try {
    await tileAddress();
    // The map service asks for no more than four at a time.
    await Promise.all([1, 2, 3, 4].map(fetchSome));
  } catch {
    throw new Error('Couldn’t get the streets. Check your internet connection.');
  }
  if (!wanted()) throw new Error('Cancelled');
  say('Reading the streets…');
  const map = await smoothly(readStreets(tiles.filter((t) => t.bytes.length)), wanted);
  last = { key, map };
  return map;
}
