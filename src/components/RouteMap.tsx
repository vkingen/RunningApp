import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { config } from '../config';
import { toDots, toLine } from '../lib/geo';
import { boundsOf, dot, toLines, type RouteMapProps } from '../lib/route';
import { themed, useLook } from '../theme';
import { MapCredit } from './MapCredit';

export function RouteMap({ path, follow, plan, marks, interactive = false, onPress }: RouteMapProps) {
  const styles = useStyles();
  const { colors, dark } = useLook();
  const [failed, setFailed] = useState(false);
  const live = follow !== undefined;

  // While running, redraw the line every 25 metres or so instead of at every step.
  const step = live ? Math.floor(path.length / 5) : path.length;
  const route = useMemo(() => toLines(path), [path, step]);
  const planned = useMemo(() => (plan ? toLine(plan) : null), [plan]);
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
        mapStyle={dark ? config.mapStyleDark : config.mapStyle}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        compass={false}
        attribution={false}
        onPress={onPress}
        onDidFailLoadingMap={() => setFailed(true)}
        onDidFinishLoadingMap={() => setFailed(false)}
      >
        {camera}
        {planned && (
          <GeoJSONSource id="plan" data={planned}>
            <Layer id="plan-line" type="line" layout={ROUND} paint={{ 'line-color': colors.accent, 'line-width': 9, 'line-opacity': 0.35 }} />
          </GeoJSONSource>
        )}
        <GeoJSONSource id="route" data={route}>
          <Layer id="route-edge" type="line" layout={ROUND} paint={{ 'line-color': colors.bg, 'line-width': 8 }} />
          <Layer id="route-line" type="line" layout={ROUND} paint={{ 'line-color': colors.accent, 'line-width': 5 }} />
        </GeoJSONSource>
        {!live && start && (
          <GeoJSONSource id="start" data={dot(start)}>
            <Layer id="start-dot" type="circle" paint={circle(colors.bg, colors.accent, 5)} />
          </GeoJSONSource>
        )}
        {!live && end && (
          <GeoJSONSource id="end" data={dot(end)}>
            <Layer id="end-dot" type="circle" paint={circle(colors.accent, colors.bg, 7)} />
          </GeoJSONSource>
        )}
        {marks && marks.length > 0 && (
          <GeoJSONSource id="marks" data={toDots(marks)}>
            <Layer id="marks-dot" type="circle" paint={circle(colors.ink, colors.bg, 7)} />
          </GeoJSONSource>
        )}
        {live && follow && (
          <GeoJSONSource id="you" data={dot(follow)}>
            <Layer id="you-dot" type="circle" paint={circle(colors.accent, colors.bg, 9)} />
          </GeoJSONSource>
        )}
      </Map>
      <MapCredit />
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

const useStyles = themed(({ colors, fonts, radius }) => ({
  box: { flex: 1, overflow: 'hidden', backgroundColor: colors.line },
  failed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  failedText: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.ink, textAlign: 'center' },
}));
