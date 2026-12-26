import { Camera, GeoJSONSource, Layer, Map, type LngLatBounds } from '@maplibre/maplibre-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { config } from '../config';
import type { PathPoint } from '../lib/types';
import { colors, fonts } from '../theme';

type Position = { lat: number; lon: number };
type Props = {
  path: PathPoint[];
  /** Follow this position. Without it, the whole route is shown. */
  follow?: Position | null;
  /** Let fingers move the map */
  interactive?: boolean;
  onPress?: () => void;
};

const MAX_POINTS = 1500;

/** One line per part of the run, so a pause leaves a gap. */
function toLines(path: PathPoint[]): GeoJSON.Feature {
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

const dot = (p: Position): GeoJSON.Feature => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
});

function boundsOf(path: PathPoint[]): LngLatBounds {
  // At least about 200 m wide, so a very short run isn't zoomed in to a single paving stone.
  const lats = path.map((p) => p.lat);
  const lons = path.map((p) => p.lon);
  const [s, n] = [lats.reduce((a, b) => Math.min(a, b)), lats.reduce((a, b) => Math.max(a, b))];
  const [w, e] = [lons.reduce((a, b) => Math.min(a, b)), lons.reduce((a, b) => Math.max(a, b))];
  const y = Math.max(0, 0.002 - (n - s)) / 2;
  const x = Math.max(0, 0.003 - (e - w)) / 2;
  return [w - x, s - y, e + x, n + y];
}

export function RouteMap({ path, follow, interactive = false, onPress }: Props) {
  const [failed, setFailed] = useState(false);
  const live = follow !== undefined;

  // While running, redraw the line every 25 metres or so instead of at every step.
  const step = live ? Math.floor(path.length / 5) : path.length;
  const route = useMemo(() => toLines(path), [path, step]);
  const start = path[0];
  const end = path[path.length - 1];

  const camera = useMemo(() => {
    if (live) {
      return follow ? <Camera center={[follow.lon, follow.lat]} zoom={15.5} duration={800} easing="ease" /> : null;
    }
    if (!start) return null;
    const padding = { top: 32, right: 32, bottom: 32, left: 32 };
    return <Camera initialViewState={{ bounds: boundsOf(path), padding }} />;
  }, [live, follow?.lat, follow?.lon, live ? null : path]);

  return (
    <View style={styles.box}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={config.mapStyle}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        compass={false}
        attributionPosition={{ bottom: 8, right: 8 }}
        onPress={onPress}
        onDidFailLoadingMap={() => setFailed(true)}
        onDidFinishLoadingMap={() => setFailed(false)}
      >
        {camera}
        <GeoJSONSource id="route" data={route}>
          <Layer id="route-edge" type="line" layout={ROUND} paint={{ 'line-color': colors.white, 'line-width': 8 }} />
          <Layer id="route-line" type="line" layout={ROUND} paint={{ 'line-color': colors.track, 'line-width': 5 }} />
        </GeoJSONSource>
        {!live && start && (
          <GeoJSONSource id="start" data={dot(start)}>
            <Layer id="start-dot" type="circle" paint={circle(colors.white, colors.track, 5)} />
          </GeoJSONSource>
        )}
        {!live && end && (
          <GeoJSONSource id="end" data={dot(end)}>
            <Layer id="end-dot" type="circle" paint={circle(colors.track, colors.white, 7)} />
          </GeoJSONSource>
        )}
        {live && follow && (
          <GeoJSONSource id="you" data={dot(follow)}>
            <Layer id="you-dot" type="circle" paint={circle(colors.flag, colors.ink, 9)} />
          </GeoJSONSource>
        )}
      </Map>
      {failed && (
        <View style={styles.failed} pointerEvents="none">
          <Text style={styles.failedText}>The map needs internet. Your route is saved.</Text>
        </View>
      )}
    </View>
  );
}

const ROUND = { 'line-join': 'round', 'line-cap': 'round' } as const;
const circle = (fill: string, edge: string, radius: number) => ({
  'circle-color': fill,
  'circle-radius': radius,
  'circle-stroke-color': edge,
  'circle-stroke-width': 3,
});

const styles = StyleSheet.create({
  box: { flex: 1, overflow: 'hidden', backgroundColor: colors.line },
  failed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  failedText: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.ink, textAlign: 'center' },
});
