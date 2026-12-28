import { boundsAround, type Place } from './geo';
import type { PathPoint } from './types';

export type { Place };
export type RouteMapProps = {
  path: PathPoint[];
  /** Follow this position. Without it, the whole route is shown. */
  follow?: Place | null;
  /** A planned route, drawn under your own */
  plan?: Place[];
  /** Spots marked by voice */
  marks?: Place[];
  /** Let fingers move the map */
  interactive?: boolean;
  onPress?: () => void;
};

const MAX_POINTS = 1500;

/** One line per part of the run, so a pause leaves a gap. */
export function toLines(path: PathPoint[]): GeoJSON.Feature {
  const every = Math.ceil(path.length / MAX_POINTS);
  const lines: [number, number][][] = [];
  let part = -1;
  path.forEach((p, i) => {
    if (p.part !== part) {
      part = p.part;
      lines.push([]);
    }
    const last = path[i + 1]?.part !== part;
    if (last || i % every === 0) lines[lines.length - 1].push([p.lon, p.lat]);
  });
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'MultiLineString', coordinates: lines.filter((l) => l.length > 1) },
  };
}

export const dot = (p: Place): GeoJSON.Feature => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
});

/** At least about 200 m wide, so a very short run isn't zoomed in to a single paving stone. */
export const boundsOf = (path: PathPoint[]) => boundsAround(path);
