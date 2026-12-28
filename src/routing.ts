import { config } from './config';
import { Adjuster } from './lib/adjust';
import { planOf } from './lib/directions';
import { likeness } from './lib/fit';
import { boundsAround, distance, fromMetres, toMetres, type Place } from './lib/geo';
import { badnessOf, LoopFinder } from './lib/loops';
import { planFrom, type Plan, type Trip } from './lib/plan';
import { smoothly } from './lib/slices';
import { Tracer } from './lib/tracer';
import { streetsNear } from './streetmap';

/** Finds routes and addresses. `streetmap.ts` gets the streets themselves. */

type Stop = Place & { type: 'break' };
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

// Loops and drawings are worked out on the phone, from the streets themselves.

export type Asking = { /** False once you've moved on to something else */ wanted: () => boolean; say: (text: string) => void };
const quietly: Asking = { wanted: () => true, say: () => {} };
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

/** Up to this distance all streets around you are read at once. Longer loops only need the ones near the circle. */
const WHOLE_KM = 8;

/** A round trip of about the distance you ask for that never uses a street twice. */
export async function routeLoop(from: Place, km: number, onStreets: boolean, { wanted, say } = quietly, direction = Math.random() * 360) {
  const target = km * 1000;
  const radius = target / (2 * Math.PI * 1.25);
  let best: { plan: Plan; badness: number } | null = null;
  const tries = km <= WHOLE_KM ? 5 : 2;
  for (let i = 0; i < tries && (!best || best.badness > 0.07); i++) {
    const degrees = direction + i * 144;
    const a = (degrees * Math.PI) / 180;
    const circle = Array.from({ length: 24 }, (_, k) =>
      fromMetres(from, radius * (Math.sin(a) + Math.sin(k * (Math.PI / 12))), radius * (Math.cos(a) + Math.cos(k * (Math.PI / 12)))),
    );
    const streets =
      km <= WHOLE_KM ? await streetsNear([from], radius * 2 + 300, wanted, say) : await streetsNear([from, ...circle], 500, wanted, say);
    say('Finding a loop…');
    await pause();
    const finder = new LoopFinder(streets, from, onStreets);
    await pause();
    const loop = finder.find(target, degrees);
    if (!loop) continue;
    const badness = badnessOf(loop, target);
    if (!best || badness < best.badness) best = { plan: planOf(streets, loop.steps, `${km} km loop`, 'loop'), badness };
  }
  if (!best) throw new Error('No loop found here. Try another distance.');
  return best.plan;
}

/** To a place and home again along other streets. */
export async function routeRound(from: Place, to: Place, name: string, onStreets: boolean, { wanted, say } = quietly) {
  const away = distance(from, to);
  if (away > 7000) throw new Error('That’s too far for finding another way back. Choose “Same way back”.');
  const middle = { lat: (from.lat + to.lat) / 2, lon: (from.lon + to.lon) / 2 };
  const streets = await streetsNear([middle], away / 2 + 700, wanted, say);
  say('Finding a route…');
  await pause();
  const loop = new LoopFinder(streets, from, onStreets).thereAndBack(to);
  if (!loop) throw new Error('There is only one way to get there. Choose “Same way back”.');
  return planOf(streets, loop.steps, name, 'loop');
}

export type Traced = { plan: Plan; likeness: number; drawing: Place[] };

/** Streets that hug a drawing. */
export async function routeDrawing(drawing: Place[], name: string, { wanted, say } = quietly): Promise<Traced> {
  const streets = await streetsNear([middleOf(drawing)], reachOf(drawing) + 250, wanted, say);
  say('Following your drawing…');
  await pause();
  const steps = await smoothly(new Tracer(streets, middleOf(drawing)).trace(drawing), wanted);
  if (!steps?.length) throw new Error('Part of the drawing has no streets under it, like water or a railway. Move it, or tap Find a good spot.');
  const plan = planOf(streets, steps, name, 'drawing');
  return { plan, likeness: likeness(drawing, plan.line), drawing };
}

export type Adjusting = {
  /** The route after a tap on the map, and what changed. A text when it can't be done, null when there's no road there. */
  tap(plan: Plan, p: Place): { plan: Plan; did: string } | string | null;
};

/** Gets the streets around a route, so it can be corrected one road at a time. */
export async function adjustRoute(plan: Plan, { wanted, say } = quietly): Promise<Adjusting> {
  const middle = middleOf(plan.line);
  const streets = await streetsNear([middle], reachOf(plan.line) + 400, wanted, say);
  await pause();
  const adjuster = new Adjuster(streets, middle);
  if (!adjuster.stepsOf(plan.line)) throw new Error('The streets on the map have changed since this route was made. Make it again to adjust it.');
  return {
    tap(now, p) {
      const change = adjuster.tap(adjuster.stepsOf(now.line)!, p);
      if (!change || typeof change === 'string') return change;
      if (!change.steps.length) return 'That road is all that’s left of the route.';
      const road = change.street || 'that road';
      return { plan: planOf(streets, change.steps, now.name, now.kind), did: change.did === 'added' ? `Now goes along ${road}.` : `Now goes round ${road}.` };
    },
  };
}

/** Moves, turns and resizes a drawing a little until the streets under it fit best. */
export async function bestSpot(drawing: Place[], name: string, { wanted, say } = quietly): Promise<Traced> {
  const middle = middleOf(drawing);
  const around = Math.min(900, 400 + reachOf(drawing) * 0.4);
  const streets = await streetsNear([middle], reachOf(drawing) * 1.2 + around, wanted, say);
  say('Trying other spots…');
  await pause();
  const tracer = new Tracer(streets, middle);
  const metres = drawing.map((p) => toMetres(middle, p));
  const spots = [{ drawing, guess: tracer.guess(drawing) }];
  for (let i = 0; i < 240; i++) {
    const size = 0.88 + Math.random() * 0.24;
    const turn = ((Math.random() - 0.5) * 40 * Math.PI) / 180;
    const x = (Math.random() - 0.5) * 2 * around;
    const y = (Math.random() - 0.5) * 2 * around;
    const moved = metres.map((p) =>
      fromMetres(middle, x + size * (p.x * Math.cos(turn) - p.y * Math.sin(turn)), y + size * (p.x * Math.sin(turn) + p.y * Math.cos(turn))),
    );
    spots.push({ drawing: moved, guess: tracer.guess(moved) });
    if (i % 8 === 0) await pause();
    if (!wanted()) throw new Error('Cancelled');
  }
  spots.sort((a, b) => a.guess - b.guess);
  let best: Traced | null = null;
  for (let i = 0; i < 4; i++) {
    say(`Trying the best spots, ${i + 1} of 4…`);
    const steps = await smoothly(tracer.trace(spots[i].drawing), wanted);
    if (!steps?.length) continue;
    const plan = planOf(streets, steps, name, 'drawing');
    const result = { plan, likeness: likeness(spots[i].drawing, plan.line), drawing: spots[i].drawing };
    if (!best || result.likeness > best.likeness) best = result;
  }
  if (!best) throw new Error('No good spot nearby. Move the map somewhere with more streets.');
  return best;
}

const middleOf = (line: Place[]): Place => {
  const [w, s, e, n] = boundsAround(line);
  return { lat: (s + n) / 2, lon: (w + e) / 2 };
};
const reachOf = (line: Place[]) => {
  const [w, s, e, n] = boundsAround(line);
  const { x, y } = toMetres({ lat: s, lon: w }, { lat: n, lon: e });
  return Math.max(x, y) / 2;
};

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
