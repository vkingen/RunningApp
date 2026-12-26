import { config } from './config';
import { fromMetres, lengths, spread, type Place } from './lib/geo';
import { likeness } from './lib/fit';
import { planFrom, type Plan, type Trip } from './lib/plan';

/** Everything that asks the internet for routes and addresses. Nothing else in the app does. */

type Stop = Place & { type: 'break' | 'via' };
export type RouteWishes = { lit: boolean };

let nextAllowed = 0;
// A browser sends its own name and would refuse the request over this one.
const HEADERS: Record<string, string> = typeof document === 'undefined' ? { 'User-Agent': config.appName } : {};

/** The free services ask for at most one question per second. */
async function ask(address: string, patienceMs = 20_000) {
  const wait = nextAllowed - performance.now();
  nextAllowed = Math.max(nextAllowed, performance.now()) + 1100;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), patienceMs);
  try {
    const answer = await fetch(address, { signal: stop.signal, headers: HEADERS });
    return { ok: answer.ok, status: answer.status, body: await answer.json().catch(() => null) };
  } catch {
    throw new Error('Couldn’t reach the route service. Check your internet connection.');
  } finally {
    clearTimeout(timer);
  }
}

async function trip(stops: Stop[], wishes: RouteWishes): Promise<Trip> {
  const question = {
    locations: stops.map((s) => ({ lat: round(s.lat), lon: round(s.lon), type: s.type })),
    costing: 'pedestrian',
    costing_options: { pedestrian: { use_lit: wishes.lit ? 1 : 0, walkway_factor: 0.9, max_distance: 100 } },
    units: 'kilometers',
    language: 'en-US',
  };
  const { ok, status, body } = await ask(`${config.routeService}?json=${encodeURIComponent(JSON.stringify(question))}`);
  if (ok && body?.trip?.legs) return body.trip;
  if (status === 429) throw new Error('The free route service is busy. Wait a minute and try again.');
  throw new Error('No route found there. Try a place closer to a road or path.');
}

const route = async (stops: Stop[], wishes: RouteWishes, name: string, kind: Plan['kind']) =>
  planFrom(await trip(stops, wishes), name, kind);

const round = (n: number) => Number(n.toFixed(6));

export function routeTo(from: Place, to: Place, name: string, andBack: boolean, wishes: RouteWishes) {
  const stops: Stop[] = [
    { ...from, type: 'break' },
    { ...to, type: 'break' },
  ];
  if (andBack) stops.push({ ...from, type: 'break' });
  return route(stops, wishes, name, andBack ? 'loop' : 'to');
}

/** A round trip of about the distance you ask for, in a random direction unless you give one (degrees). */
export async function routeLoop(from: Place, km: number, wishes: RouteWishes, direction = Math.random() * 360) {
  const target = km * 1000;
  let radius = target / (2 * Math.PI * 1.25);
  let best: Plan | null = null;
  const miss = (p: Plan) => Math.abs(p.lengthM - target) / target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const a = (direction * Math.PI) / 180;
    const centre = { x: radius * Math.sin(a), y: radius * Math.cos(a) };
    const around = [90, 180, 270].map((turn): Stop => {
      const b = a + Math.PI + (turn * Math.PI) / 180;
      return { ...fromMetres(from, centre.x + radius * Math.sin(b), centre.y + radius * Math.cos(b)), type: 'via' };
    });
    try {
      const plan = await route([{ ...from, type: 'break' }, ...around, { ...from, type: 'break' }], wishes, `${km} km loop`, 'loop');
      if (!best || miss(plan) < miss(best)) best = plan;
      if (miss(best) < 0.07) break;
      radius *= Math.min(1.6, Math.max(0.5, target / plan.lengthM));
    } catch (e) {
      // Probably water. Try another direction.
      if (attempt === 3 && !best) throw e;
      direction += 97;
    }
  }
  return best!;
}

/** Finds streets that follow a drawing. Asks in pieces, because the service takes ten places at a time. */
export async function routeDrawing(drawing: Place[], name: string, wishes: RouteWishes) {
  const total = lengths(drawing)[drawing.length - 1];
  const pieces = Math.min(5, Math.max(1, Math.ceil(total / (EACH * 170))));
  const stops = spread(drawing, pieces * EACH + 1);
  const legs: Trip['legs'] = [];
  for (let i = 0; i < pieces; i++) {
    const part = stops.slice(i * EACH, (i + 1) * EACH + 1);
    legs.push(...(await trip(part.map((p, k): Stop => ({ ...p, type: k === 0 || k === EACH ? 'break' : 'via' })), wishes)).legs);
  }
  const plan = planFrom({ legs }, name, 'drawing');
  return { plan, likeness: likeness(drawing, plan.line) };
}

const EACH = 9;

export type Found = { name: string; about: string; place: Place };

export async function searchPlaces(text: string, near: Place | null): Promise<Found[]> {
  const first = await askPhoton(text, near).catch(() => null);
  if (first?.length) return first;
  const second = await askNominatim(text, near).catch(() => null);
  const answer = second ?? first;
  if (!answer) throw new Error('Address search isn’t answering right now. Tap the map instead.');
  return answer;
}

async function askPhoton(text: string, near: Place | null): Promise<Found[]> {
  const bias = near ? `&lat=${near.lat.toFixed(2)}&lon=${near.lon.toFixed(2)}` : '';
  const { ok, body } = await ask(`${config.searchService}?q=${encodeURIComponent(text)}&limit=6${bias}`, 6000);
  if (!ok || !Array.isArray(body?.features)) throw new Error('No answer');
  return body.features.map(({ properties: p, geometry }: any): Found => {
    const street = [p.street, p.housenumber].filter(Boolean).join(' ');
    return found(p.name, street, [p.district, p.city, p.country], geometry.coordinates[1], geometry.coordinates[0]);
  });
}

async function askNominatim(text: string, near: Place | null): Promise<Found[]> {
  // Prefers places within about 30 km, but finds others too.
  const box = near ? `&viewbox=${[near.lon - 0.5, near.lat + 0.3, near.lon + 0.5, near.lat - 0.3].map((n) => n.toFixed(2)).join(',')}` : '';
  const { ok, body } = await ask(`${config.searchBackup}?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(text)}${box}`, 10_000);
  if (!ok || !Array.isArray(body)) throw new Error('No answer');
  return body.map(({ name, address: a = {}, lat, lon }: any): Found => {
    const street = [a.road, a.house_number].filter(Boolean).join(' ');
    return found(name, street, [a.suburb, a.city ?? a.town ?? a.village ?? a.municipality, a.country], Number(lat), Number(lon));
  });
}

function found(title: string | undefined, street: string, area: (string | undefined)[], lat: number, lon: number): Found {
  const name = title || street || area.find(Boolean) || 'Unnamed place';
  const about = [...new Set([street, ...area])].filter((x) => x && x !== name).join(', ');
  return { name, about, place: { lat, lon } };
}
