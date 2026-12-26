import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { config } from '../config';
import { boundsAround, toArrows, toDots, toLine, type Bounds } from '../lib/geo';
import type { PlanMapProps } from '../lib/planmap';
import { useLook } from '../theme';
import { MapCredit } from './MapCredit';
import { DrawLayer } from './DrawLayer';

/** PC version only: the planning map, drawn by MapLibre for browsers. */
export function PlanMap(props: PlanMapProps) {
  const { colors, dark } = useLook();
  const box = useRef<any>(null);
  const map = useRef<any>(null);
  const latest = useRef(props);
  latest.current = props;
  const { line, outline, pins, here, fit, drawing } = props;

  const bounds = (): Bounds | null => {
    const b = map.current?.getBounds();
    return b ? [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()] : null;
  };
  const update = () => {
    const m = map.current;
    if (!m?.getSource('route')) return;
    m.getSource('outline').setData(toLine(latest.current.outline));
    m.getSource('route').setData(toLine(latest.current.line));
    m.getSource('arrows').setData(toArrows(latest.current.arrows ? latest.current.line : []));
    m.getSource('pins').setData(toDots(latest.current.pins));
    m.getSource('here').setData(toDots(latest.current.here ? [latest.current.here] : []));
  };

  useEffect(() => {
    const { centre } = latest.current;
    const m = new (window as any).maplibregl.Map({
      container: box.current,
      style: dark ? config.mapStyleDark : config.mapStyle,
      center: [centre.lon, centre.lat],
      zoom: 13.5,
      dragRotate: false,
      attributionControl: false,
    });
    map.current = m;
    // Not 'load': that waits for every last map tile, and one slow tile would hide the route.
    m.on('style.load', () => {
      const empty = { type: 'FeatureCollection', features: [] };
      for (const id of ['outline', 'route', 'arrows', 'pins', 'here']) m.addSource(id, { type: 'geojson', data: empty });
      const layout = { 'line-join': 'round', 'line-cap': 'round' };
      m.addLayer({ id: 'outline', type: 'line', source: 'outline', layout, paint: { 'line-color': colors.ink, 'line-width': 2.5, 'line-dasharray': [1, 2] } });
      m.addLayer({ id: 'edge', type: 'line', source: 'route', layout, paint: { 'line-color': colors.bg, 'line-width': 8 } });
      m.addLayer({ id: 'line', type: 'line', source: 'route', layout, paint: { 'line-color': colors.accent, 'line-width': 5 } });
      m.addLayer({ id: 'arrows', type: 'line', source: 'arrows', layout, paint: { 'line-color': colors.ink, 'line-width': 3.5 } });
      m.addLayer({ id: 'pins', type: 'circle', source: 'pins', paint: { 'circle-color': colors.accent, 'circle-radius': 8, 'circle-stroke-color': colors.bg, 'circle-stroke-width': 3 } });
      m.addLayer({ id: 'here-ring', type: 'circle', source: 'here', paint: { 'circle-color': colors.accent, 'circle-opacity': 0.22, 'circle-radius': 20 } });
      m.addLayer({ id: 'here-dot', type: 'circle', source: 'here', paint: { 'circle-color': colors.accent, 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
      update();
    });
    m.on('resize', () => Date.now() - fittedAt.current < 1500 && show());
    m.on('click', (e: any) => latest.current.onTap({ lat: e.lngLat.lat, lon: e.lngLat.lng }));
    m.on('moveend', () => latest.current.onMove(bounds()!));
    return () => m.remove();
  }, [dark, colors]);

  useEffect(update, [line, outline, pins, here?.lat, here?.lon]);
  // Showing a result makes the map lower. Fit once more then, or the bottom of the route is cut off.
  const fittedAt = useRef(0);
  const show = () => {
    const places = latest.current.fit;
    if (places) map.current?.fitBounds(boundsAround(places, places.length === 1 ? 1500 : 200), { padding: 40, duration: 600 });
  };
  useEffect(() => {
    fittedAt.current = Date.now();
    show();
  }, [fit]);

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.line }}>
      <View ref={box} style={{ flex: 1 }} />
      <MapCredit />
      {drawing && <DrawLayer bounds={bounds} onDraw={props.onDraw} />}
    </View>
  );
}
