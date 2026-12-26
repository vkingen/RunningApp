import { boundsAround, lengths, nearest, spread, toMetres, type Place } from './geo';

/**
 * How much a route looks like the drawing, 0 to 100. Checks both ways: every part of the drawing should have
 * route next to it, and the route shouldn't have extra bits.
 */
export function likeness(drawing: Place[], route: Place[]) {
  if (drawing.length < 2 || route.length < 2) return 0;
  const [w, s, e, n] = boundsAround(drawing);
  const { x, y } = toMetres({ lat: s, lon: w }, { lat: n, lon: e });
  // A thin drawing, like the letter I, isn't as small as its area.
  const size = Math.max(Math.sqrt(x * y), Math.max(x, y) / 2);
  const away = (from: Place[], to: Place[]) => {
    const along = lengths(to);
    const places = spread(from, 80);
    return places.reduce((sum, p) => sum + nearest(to, along, p).off, 0) / places.length;
  };
  const miss = (away(drawing, route) + away(route, drawing)) / 2 / size;
  // On average a tenth of the drawing's size away is hard to recognise.
  return Math.round(100 * Math.max(0, 1 - miss / 0.1));
}
