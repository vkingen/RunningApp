import { Camera, GeoJSONSource, Layer, Map, type MapRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { config } from '../config';
import { boundsAround, toDots, toLine, type Bounds } from '../lib/geo';
import type { PlanMapProps } from '../lib/planmap';
import { themed, useLook } from '../theme';
import { DrawLayer } from './DrawLayer';

/** The map for planning: tap a place, move it around, or draw on it. */
export function PlanMap({ centre, line, outline, pins, fit, drawing, onTap, onMove, onDraw }: PlanMapProps) {
  const styles = useStyles();
  const { colors, dark } = useLook();
  const map = useRef<MapRef>(null);
  const bounds = useRef<Bounds | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (drawing) map.current?.getBounds().then((b) => (bounds.current = b as Bounds)).catch(() => {});
  }, [drawing]);

  const camera = useMemo(
    () =>
      fit ? (
        <Camera bounds={boundsAround(fit)} padding={{ top: 40, right: 40, bottom: 40, left: 40 }} duration={600} easing="ease" />
      ) : (
        <Camera initialViewState={{ center: [centre.lon, centre.lat], zoom: 13.5 }} />
      ),
    [fit],
  );

  return (
    <View style={styles.box}>
      <Map
        ref={map}
        style={StyleSheet.absoluteFill}
        mapStyle={dark ? config.mapStyleDark : config.mapStyle}
        dragPan={!drawing}
        touchZoom={!drawing}
        doubleTapZoom={!drawing}
        touchRotate={false}
        touchPitch={false}
        logo={false}
        compass={false}
        attributionPosition={{ bottom: 8, right: 8 }}
        onPress={(e) => onTap({ lon: e.nativeEvent.lngLat[0], lat: e.nativeEvent.lngLat[1] })}
        onRegionDidChange={(e) => {
          bounds.current = e.nativeEvent.bounds as Bounds;
          onMove(bounds.current);
        }}
        onDidFailLoadingMap={() => setFailed(true)}
        onDidFinishLoadingMap={() => setFailed(false)}
      >
        {camera}
        <GeoJSONSource id="outline" data={toLine(outline)}>
          <Layer id="outline-line" type="line" layout={ROUND} paint={{ 'line-color': colors.ink, 'line-width': 2.5, 'line-dasharray': [1, 2] }} />
        </GeoJSONSource>
        <GeoJSONSource id="route" data={toLine(line)}>
          <Layer id="route-edge" type="line" layout={ROUND} paint={{ 'line-color': colors.bg, 'line-width': 8 }} />
          <Layer id="route-line" type="line" layout={ROUND} paint={{ 'line-color': colors.accent, 'line-width': 5 }} />
        </GeoJSONSource>
        <GeoJSONSource id="pins" data={toDots(pins)}>
          <Layer
            id="pins-dot"
            type="circle"
            paint={{ 'circle-color': colors.accent, 'circle-radius': 8, 'circle-stroke-color': colors.bg, 'circle-stroke-width': 3 }}
          />
        </GeoJSONSource>
      </Map>
      {drawing && <DrawLayer bounds={() => bounds.current} onDraw={onDraw} />}
      {failed && (
        <View style={styles.failed} pointerEvents="none">
          <Text style={styles.failedText}>Planning a route needs internet.</Text>
        </View>
      )}
    </View>
  );
}

const ROUND = { 'line-join': 'round', 'line-cap': 'round' } as const;

const useStyles = themed(({ colors, fonts }) => ({
  box: { flex: 1, overflow: 'hidden', backgroundColor: colors.line },
  failed: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 24 },
  failedText: { fontFamily: fonts.text, fontSize: 16, color: colors.ink },
}));
