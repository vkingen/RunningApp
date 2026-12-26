import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type MapRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { config } from '../config';
import { boundsAround, toArrows, toDots, toLine, type Bounds } from '../lib/geo';
import type { PlanMapProps } from '../lib/planmap';
import { themed, useLook } from '../theme';
import { MapCredit } from './MapCredit';
import { DrawLayer } from './DrawLayer';

/** The map for planning: tap a place, move it around, or draw on it. */
export function PlanMap({ centre, line, arrows, outline, pins, here, fit, drawing, onTap, onMove, onDraw }: PlanMapProps) {
  const styles = useStyles();
  const { colors, dark } = useLook();
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const [start] = useState(centre);
  const [loaded, setLoaded] = useState(false);
  // Showing a result makes the map lower. Fit once more then, or the bottom of the route is cut off.
  const [settled, setSettled] = useState(0);
  const fittedAt = useRef(0);
  useEffect(() => void (fittedAt.current = Date.now()), [fit]);
  const bounds = useRef<Bounds | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (drawing) map.current?.getBounds().then((b) => (bounds.current = b as Bounds)).catch(() => {});
  }, [drawing]);

  useEffect(() => {
    if (!fit || !loaded) return;
    camera.current?.fitBounds(boundsAround(fit, fit.length === 1 ? 1500 : 200), {
      padding: { top: 40, right: 40, bottom: 40, left: 40 },
      duration: 600,
      easing: 'ease',
    });
  }, [fit, loaded, settled]);

  return (
    <View style={styles.box} onLayout={() => Date.now() - fittedAt.current < 1500 && setSettled((n) => n + 1)}>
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
        attribution={false}
        onPress={(e) => onTap({ lon: e.nativeEvent.lngLat[0], lat: e.nativeEvent.lngLat[1] })}
        onRegionDidChange={(e) => {
          bounds.current = e.nativeEvent.bounds as Bounds;
          onMove(bounds.current);
        }}
        onDidFailLoadingMap={() => setFailed(true)}
        onDidFinishLoadingStyle={() => setLoaded(true)}
        onDidFinishLoadingMap={() => setFailed(false)}
      >
        <Camera ref={camera} initialViewState={{ center: [start.lon, start.lat], zoom: 13.5 }} />
        {outline.length > 1 && (
          <GeoJSONSource id="outline" data={toLine(outline)}>
            <Layer id="outline-line" type="line" layout={ROUND} paint={{ 'line-color': colors.ink, 'line-width': 2.5, 'line-dasharray': [1, 2] }} />
          </GeoJSONSource>
        )}
        {line.length > 1 && (
          <GeoJSONSource id="route" data={toLine(line)}>
            <Layer id="route-edge" type="line" layout={ROUND} paint={{ 'line-color': colors.bg, 'line-width': 8 }} />
            <Layer id="route-line" type="line" layout={ROUND} paint={{ 'line-color': colors.accent, 'line-width': 5 }} />
          </GeoJSONSource>
        )}
        {line.length > 1 && arrows && (
          <GeoJSONSource id="arrows" data={toArrows(line)}>
            <Layer id="arrows-line" type="line" layout={ROUND} paint={{ 'line-color': colors.ink, 'line-width': 3.5 }} />
          </GeoJSONSource>
        )}
        {pins.length > 0 && (
          <GeoJSONSource id="pins" data={toDots(pins)}>
            <Layer
              id="pins-dot"
              type="circle"
              paint={{ 'circle-color': colors.accent, 'circle-radius': 8, 'circle-stroke-color': colors.bg, 'circle-stroke-width': 3 }}
            />
          </GeoJSONSource>
        )}
        {here && (
          <GeoJSONSource id="here" data={toDots([here])}>
            <Layer id="here-ring" type="circle" paint={{ 'circle-color': colors.accent, 'circle-opacity': 0.22, 'circle-radius': 20 }} />
            <Layer
              id="here-dot"
              type="circle"
              paint={{ 'circle-color': colors.accent, 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 }}
            />
          </GeoJSONSource>
        )}
      </Map>
      <MapCredit />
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
