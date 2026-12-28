import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { likeness } from '../src/lib/fit';
import { clockwise, reversed } from '../src/lib/directions';
import { decodeLine, distance, fromMetres, lengths, nearest, placeAt, screenToPlace, toMetres, type Place } from '../src/lib/geo';
import { Navigator } from '../src/lib/navigator';
import { planFrom, withoutDetours, type Plan } from '../src/lib/plan';
import { onMap, shapes, startNear, tidy, wordOutline } from '../src/lib/shapes';
import { adjustRoute, bestSpot, routeDrawing, routeLoop, routeRound, routeTo, searchPlaces } from '../src/routing';
import { answer, encodeLine, tileAnswer } from './streets';

const HOME: Place = { lat: 55.6867, lon: 12.5701 };
const at = (x: number, y: number) => fromMetres(HOME, x, y);
const plan = (line: Place[], extra: Partial<Plan> = {}): Plan => ({
  name: 'Test', kind: 'loop', line, lengthM: lengths(line).at(-1)!, turns: [], ...extra,
});

/** Runs along a line and collects what is said. `side` moves the runner that many metres to the right. */
function run(nav: Navigator, line: Place[], { side = (_: number): number => 0, speed = 3, t0 = 0 } = {}) {
  const along = lengths(line);
  const said: { m: number; text: string }[] = [];
  let t = t0;
  for (let m = 0; m <= along.at(-1)!; m += speed) {
    const p = placeAt(line, along, m);
    const d = toMetres(p, placeAt(line, along, m + 2));
    const len = Math.hypot(d.x, d.y) || 1;
    const wobble = 4 * Math.sin(t / 9000);
    const off = side(m) + wobble;
    const place = fromMetres(p, (off * d.y) / len, (-off * d.x) / len);
    const g = nav.update({ ...place, t, acc: 5, speed });
    if (g.say) said.push({ m, text: g.say });
    t += 1000;
  }
  return said;
}

it('reads a real answer from the route service', () => {
  // Copenhagen, from the lakes to the national gallery, asked on 26 December 2026.
  const shape =
    '}ezeiBkue~VmYef@qAyEiGaKmDwDue@aw@Q{AAoBr@mCvAsDv@uBr@oBdAsC}AoC{KqRcD{FuBuDeUu_@m@aARk@{JkPEsFA{BmHiOkF}Iq@mAy@aBYw@`@aAWK_D{AaAa@e@U]O]UWMfI_SAi@g@{CeB|BkB_EcEmDgA{A{@iCw@_AwIm^{Ie\\}Lue@aDgMsGsWyFsTr@_ApAoBr@aAi@_IcI}XwEgPs@}IC_HIcRCS';
  const turn = (type: number, begin_shape_index: number, text: string) => ({ type, begin_shape_index, instruction: text, verbal_pre_transition_instruction: text });
  const p = planFrom(
    {
      legs: [{
        shape,
        maneuvers: [
          turn(2, 0, 'Walk northeast.'),
          turn(15, 12, 'Turn left onto Øster Farimagsgade.'),
          turn(10, 18, 'Turn right. Then Turn left onto the walkway.'),
          turn(15, 19, 'Turn left onto the walkway.'),
          turn(10, 50, 'Turn right onto the walkway.'),
          turn(4, 60, 'You have arrived at your destination.'),
        ],
      }],
    },
    'Gallery', 'to',
  );
  expect(p.line).toHaveLength(61);
  expect(Math.abs(p.lengthM - 831)).toBeLessThan(6);
  expect(distance(p.line[0], HOME)).toBeLessThan(20);
  // The second of two turns right after each other is part of the first.
  expect(p.turns.map((t) => t.text)).toEqual([
    'Turn left onto Øster Farimagsgade.', 'Turn right, then turn left onto the walkway.', 'Turn right onto the walkway.',
  ]);
  expect(Math.abs(p.turns[0].at - 223)).toBeLessThan(4);
  expect(encodeLine(decodeLine(shape))).toBe(shape);
});

it('cuts out side streets that only touch a waypoint, but keeps long there-and-backs', () => {
  const line = [at(0, 0), at(200, 0), at(200, 60), at(200, 0), at(200, -300)];
  const marks = [{ index: 1, text: 'Turn left.' }, { index: 2, text: 'Make a U-turn.' }, { index: 3, text: 'Go straight.' }];
  const cut = withoutDetours(line, marks, [, , , 'Elm Street'] as string[]);
  expect(cut.line).toHaveLength(3);
  expect(cut.marks).toEqual([{ index: 1, text: 'Turn right onto Elm Street.' }]);
  const far = [at(0, 0), at(200, 0), at(200, 400), at(200, 0), at(400, 0)];
  expect(withoutDetours(far, [], []).line).toHaveLength(5);
  // A side street with its own side street
  const nested = [at(0, 0), at(200, 0), at(200, 50), at(230, 50), at(200, 50), at(200, 0), at(400, 0)];
  expect(withoutDetours(nested, [], []).line).toHaveLength(3);
});

it('says each turn once, in time, and knows the end', () => {
  const line = [at(0, 0), at(0, 500), at(300, 500), at(300, 0), at(0, 0)];
  const nav = new Navigator(plan(line, {
    turns: [{ at: 500, text: 'Turn right onto Elm Street.' }, { at: 800, text: 'Turn right.' }, { at: 1300, text: 'Turn right.' }],
  }));
  const said = run(nav, line);
  expect(said.map((s) => s.text.replace(/In [34]0 metres/, 'In 40 metres'))).toEqual([
    'Route started. 1.6 kilometres.',
    'In 40 metres, turn right onto Elm Street.',
    'In 40 metres, turn right.',
    'In 40 metres, turn right.',
    'That’s the whole route. Well run.',
  ]);
  expect(500 - said[1].m).toBeGreaterThan(30);
  expect(500 - said[1].m).toBeLessThan(45);
  expect(nav.guidance.state).toBe('arrived');
});

it('stays on the right part where a route crosses itself', () => {
  // A figure eight: the middle is passed twice.
  const line = [at(0, 0), at(300, 300), at(300, 0), at(0, 300), at(0, 0)];
  const nav = new Navigator(plan(line));
  const along = lengths(line);
  let last = 0;
  for (let m = 0; m < along.at(-1)! - 25; m += 3) {
    const g = nav.update({ ...placeAt(line, along, m), t: m * 333, acc: 5, speed: 3 });
    expect(Math.abs(g.along - m)).toBeLessThan(45);
    expect(g.along).toBeGreaterThanOrEqual(last);
    last = g.along;
  }
});

it('notices leaving the route and coming back, without repeating old turns', () => {
  const line = [at(0, 0), at(0, 2000)];
  const nav = new Navigator(plan(line, { turns: [{ at: 700, text: 'Skipped.' }, { at: 1500, text: 'Turn left.' }] }));
  const said = run(nav, line, { side: (m) => (m > 500 && m < 1000 ? 90 : 0) }).map((s) => s.text);
  expect(said[1]).toBe('You’ve left the route. It’s 90 metres away.');
  expect(said[2]).toBe('Back on the route.');
  expect(said[3]).toBe('In 40 metres, turn left.');
  expect(said).toHaveLength(5);
});

it('waits until you reach the start', () => {
  const nav = new Navigator(plan([at(0, 0), at(0, 1000)]));
  expect(nav.update({ ...at(-300, 0), t: 0, acc: 5, speed: 3 })).toMatchObject({ state: 'toStart', say: null });
  expect(Math.round(nav.guidance.offM)).toBe(300);
  expect(nav.update({ ...at(-5, 0), t: 1000, acc: 5, speed: 3 }).state).toBe('on');
});

it('goes on in the middle after the app was closed', () => {
  const line = [at(0, 0), at(0, 1000), at(500, 1000)];
  const nav = new Navigator(plan(line, { turns: [{ at: 300, text: 'Old.' }, { at: 1000, text: 'Turn right.' }] }), 600);
  const g = nav.update({ ...at(0, 965), t: 0, acc: 5, speed: 3 });
  // 365 metres on from where we were, so further than it normally looks ahead.
  expect(g.state).toBe('on');
  let said: string | null = null;
  for (let i = 0; i < 12; i++) said ??= nav.update({ ...at(0, 965 + i), t: 1000 * (i + 1), acc: 5, speed: 1 }).say;
  expect(nav.guidance.state).toBe('on');
  expect(nav.guidance.next?.text).toBe('Turn right.');
});

it('puts a drawing on the map at the right size and place', () => {
  for (const s of shapes) {
    const line = onMap(s.outline, HOME, 4000, 90);
    expect(Math.abs(lengths(line).at(-1)! - 4000)).toBeLessThan(5);
    expect(distance(line[0], line.at(-1)!)).toBeLessThan(5);
  }
  const line = onMap(shapes[0].outline, HOME, 4000);
  const near = startNear(line, at(3000, 0));
  expect(near).toHaveLength(line.length);
  expect(distance(near[0], near.at(-1)!)).toBeLessThan(1);
  expect(Math.min(...line.map((p) => distance(p, at(3000, 0))))).toBeCloseTo(distance(near[0], at(3000, 0)), 0);
  expect(wordOutline('Løb!').length).toBeGreaterThan(15);
  expect(wordOutline('?')).toHaveLength(0);
});

it('turns finger positions into places', () => {
  const box: [number, number, number, number] = [12.5, 55.6, 12.6, 55.7];
  expect(screenToPlace(box, 0, 0)).toMatchObject({ lon: 12.5 });
  expect(screenToPlace(box, 0, 0).lat).toBeCloseTo(55.7, 6);
  expect(screenToPlace(box, 1, 1).lat).toBeCloseTo(55.6, 6);
  expect(screenToPlace(box, 0.5, 0.5).lat).toBeCloseTo(55.65, 3);
  const circle = Array.from({ length: 100 }, (_, i) => at(300 * Math.cos(i / 16), 300 * Math.sin(i / 16)));
  const clean = tidy(circle, 30);
  expect(clean.length).toBeLessThan(70);
  expect(distance(clean[0], clean.at(-1)!)).toBeLessThan(1);
});

it('scores how much a route looks like the drawing', () => {
  const heart = onMap(shapes[0].outline, HOME, 5000);
  expect(likeness(heart, heart)).toBe(100);
  expect(likeness(heart, heart.map((p) => fromMetres(p, 30, 30)))).toBeGreaterThan(60);
  expect(likeness(heart, onMap(shapes[4].outline, HOME, 5000))).toBeLessThan(60);
  expect(likeness(heart, [at(0, 0), at(3000, 0)])).toBe(0);
});

// Asking for routes, with a pretend city instead of the internet

let asked: any[] = [];
beforeEach(() => {
  asked = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('fetch', async (address: string) => {
    if (address.includes('tiles')) return tileAnswer(address);
    const question = JSON.parse(new URL(address).searchParams.get('json')!);
    asked.push(question);
    // The real service refuses more than ten.
    if (question.locations.length > 10) return { ok: false, status: 400, json: async () => ({ error_code: 150 }) };
    return { ok: true, status: 200, json: async () => answer(question) };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function settle<T>(task: Promise<T>) {
  task.catch(() => {});
  await vi.runAllTimersAsync();
  return task;
}

/** Every piece of a route between two corners, to see if one is used twice. */
const pieces = (line: Place[]) => {
  const spots = line.map((p) => `${Math.round(toMetres(HOME, p).x / 8)},${Math.round(toMetres(HOME, p).y / 8)}`);
  return spots.slice(1).map((s, i) => [s, spots[i]].sort().join(' '));
};

it('finds loops of about the right length that never use a street twice', async () => {
  for (const [km, direction] of [[3, 0], [5, 77], [8, 200], [12, 300]]) {
    const p = await settle(routeLoop(HOME, km, false, undefined, direction));
    expect(Math.abs(p.lengthM - km * 1000) / (km * 1000)).toBeLessThan(0.12);
    expect(distance(p.line[0], p.line.at(-1)!)).toBeLessThan(5);
    const all = pieces(p.line);
    expect(new Set(all).size).toBe(all.length);
  }
});

it('turns a loop the other way round, with the right turns', async () => {
  const p = await settle(routeLoop(HOME, 4, false, undefined, 45));
  const other = reversed(p)!;
  expect(clockwise(other.line)).toBe(!clockwise(p.line));
  expect(other.lengthM).toBe(p.lengthM);
  expect(other.turns.length).toBe(p.turns.length);
  for (const q of [p, other]) {
    const said = run(new Navigator(q), q.line).map((s) => s.text);
    expect(said.at(-1)).toContain('whole route');
    expect(said.some((t) => /turn (left|right) onto (Row|Line) -?\d+/.test(t))).toBe(true);
    expect(said).not.toContain('Back on the route.');
  }
  // Left one way is right the other way.
  const lefts = (q: Plan) => q.turns.filter((t) => t.text.includes('left')).length;
  expect(lefts(other)).toBe(p.turns.length - lefts(p));
});

it('goes home from a place along other streets', async () => {
  const p = await settle(routeRound(HOME, at(1500, 700), 'Park', false));
  const all = pieces(p.line);
  expect(new Set(all).size).toBe(all.length);
  expect(Math.min(...p.line.map((q) => distance(q, at(1500, 700))))).toBeLessThan(100);
  expect(distance(p.line[0], p.line.at(-1)!)).toBeLessThan(5);
});

it('goes there, and back when asked', async () => {
  const there = await settle(routeTo(HOME, at(1000, 600), 'Park', false, { lit: true }));
  const back = await settle(routeTo(HOME, at(1000, 600), 'Park', true, { lit: false }));
  expect(there.kind).toBe('to');
  expect(back.lengthM).toBeCloseTo(2 * there.lengthM, 0);
  expect(asked[0].costing_options.pedestrian.use_lit).toBe(1);
});

it('keeps close to a drawing, also for a letter that goes back over itself', async () => {
  for (const [outline, m] of [[shapes[0].outline, 5000], [wordOutline('E'), 5000], [wordOutline('I'), 3000], [wordOutline('LØB'), 11_000]] as const) {
    const drawing = onMap(outline, HOME, m);
    const { plan: p, likeness: score } = await settle(routeDrawing(drawing, 'Test'));
    const along = lengths(drawing);
    const off = p.line.map((q) => nearest(drawing, along, q).off);
    // A straight line halfway between two streets is 60 metres from both. That is as bad as it gets.
    expect(off.reduce((a, b) => a + b, 0) / off.length).toBeLessThan(62);
    if (outline.some((o) => o.x !== outline[0].x)) expect(score).toBeGreaterThan(50);
    const said = run(new Navigator(p), p.line).map((s) => s.text);
    expect(said.at(-1)).toContain('whole route');
  }
});

it('finds a spot where a drawing fits at least as well', async () => {
  const drawing = onMap(shapes[4].outline, HOME, 4000, 20);
  const before = await settle(routeDrawing(drawing, 'House'));
  const after = await settle(bestSpot(drawing, 'House'));
  expect(after.likeness).toBeGreaterThanOrEqual(before.likeness - 3);
  expect(distance(after.drawing[0], drawing[0])).toBeLessThan(3000);
});

it('says so when there are no streets', async () => {
  await expect(settle(routeDrawing(onMap(shapes[0].outline, at(30_000, 0), 4000), 'Sea'))).rejects.toThrow('no streets');
});

it('explains what went wrong', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: false, status: 429, json: async () => null }));
  await expect(settle(routeTo(HOME, at(500, 0), '', false, { lit: false }))).rejects.toThrow('busy');
  vi.stubGlobal('fetch', async () => { throw new TypeError('Network request failed'); });
  await expect(settle(routeTo(HOME, at(500, 0), '', false, { lit: false }))).rejects.toThrow('internet');
});

it('searches addresses, and asks the second service when the first is down', async () => {
  const photon = { features: [{ properties: { street: 'Main', housenumber: '1', city: 'Aarhus' }, geometry: { coordinates: [10, 56] } }] };
  // Copied from a real answer on 26 December 2026
  const nominatim = [{ lat: '55.6876210', lon: '12.5618700', name: '', address: { house_number: '12', road: 'Nørrebrogade', suburb: 'Nørrebro', city: 'Copenhagen', country: 'Denmark' } }];
  let down = false;
  vi.stubGlobal('fetch', async (address: string) =>
    address.includes('photon')
      ? { ok: !down, status: down ? 503 : 200, json: async () => (down ? null : photon) }
      : { ok: true, status: 200, json: async () => nominatim },
  );
  expect(await settle(searchPlaces('main 1', HOME))).toEqual([{ name: 'Main 1', about: 'Aarhus', place: { lat: 56, lon: 10 } }]);
  down = true;
  expect(await settle(searchPlaces('nørrebrogade 12', HOME))).toEqual([
    { name: 'Nørrebrogade 12', about: 'Nørrebro, Copenhagen, Denmark', place: { lat: 55.687621, lon: 12.56187 } },
  ]);
});

/** Every point of the route follows on from the one before, along a street. */
const whole = (p: Plan) => p.line.slice(1).every((q, i) => distance(q, p.line[i]) < 130);

it('corrects a route one road at a time', async () => {
  const p = await settle(routeDrawing(onMap(shapes[0].outline, HOME, 4000), 'Heart'));
  const adjusting = await settle(adjustRoute(p.plan));
  const along = lengths(p.plan.line);
  // A road that the route uses: it goes round the block instead.
  const spot = placeAt(p.plan.line, along, along.at(-1)! * 0.3 + 5);
  const round = adjusting.tap(p.plan, spot) as { plan: Plan; did: string };
  expect(round.did).toMatch(/^Now goes round (Row|Line)/);
  expect(nearest(round.plan.line, lengths(round.plan.line), spot).off).toBeGreaterThan(5);
  expect(Math.abs(round.plan.lengthM - p.plan.lengthM)).toBeLessThan(500);
  expect(whole(round.plan)).toBe(true);
  // Tapping it again brings it back.
  const again = adjusting.tap(round.plan, spot) as { plan: Plan; did: string };
  expect(again.did).toMatch(/^Now goes along/);
  expect(nearest(again.plan.line, lengths(again.plan.line), spot).off).toBeLessThan(2);
  expect(Math.abs(again.plan.lengthM - p.plan.lengthM)).toBeLessThan(300);
  expect(distance(again.plan.line[0], again.plan.line.at(-1)!)).toBeLessThan(3);
  expect(again.plan.turns.length).toBeGreaterThan(3);
  // Far away there is nothing to change.
  expect(typeof adjusting.tap(p.plan, at(9000, 9000))).not.toBe('undefined');
});
