import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { config } from '../config';
import { toLine } from '../lib/geo';
import { boundsOf, dot, toLines, type RouteMapProps } from '../lib/route';
import { MapCredit } from './MapCredit';
import { useLook } from '../theme';

/** PC version only: the same map, drawn by MapLibre for browsers. */
export function RouteMap({ path, follow, plan, interactive = false, onPress }: RouteMapProps) {
  const { colors, dark } = useLook();
  const box = useRef<any>(null);
  const map = useRef<any>(null);
  const live = follow !== undefined;
  const latest = useRef({ path, follow, plan });
  latest.current = { path, follow, plan };

  const update = () => {
    const m = map.current;
    if (!m?.getSource('route')) return;
    const { path: p, follow: f } = latest.current;
    m.getSource('route').setData(toLines(p));
    m.getSource('plan').setData(toLine(latest.current.plan ?? []));
    const place = live ? f : p[p.length - 1];
    if (place) m.getSource('end').setData(dot(place));
    if (!live && p[0]) m.getSource('start').setData(dot(p[0]));
    if (live && f) m.easeTo({ center: [f.lon, f.lat], duration: 400 });
  };

  useEffect(() => {
    const maplibre = (window as any).maplibregl;
    const { path: p, follow: f } = latest.current;
    const m = new maplibre.Map({
      container: box.current,
      style: dark ? config.mapStyleDark : config.mapStyle,
      interactive,
      attributionControl: false,
      ...(live || p.length === 0
        ? { center: f ? [f.lon, f.lat] : [12.5683, 55.6761], zoom: 15 }
        : { bounds: boundsOf(p), fitBoundsOptions: { padding: 32 } }),
    });
    map.current = m;
    m.on('style.load', () => {
      const empty = { type: 'FeatureCollection', features: [] };
      for (const id of ['plan', 'route', 'start', 'end']) m.addSource(id, { type: 'geojson', data: empty });
      const layout = { 'line-join': 'round', 'line-cap': 'round' };
      const circle = (fill: string, edge: string, r: number) => ({
        'circle-color': fill, 'circle-radius': r, 'circle-stroke-color': edge, 'circle-stroke-width': 3,
      });
      m.addLayer({ id: 'plan', type: 'line', source: 'plan', layout, paint: { 'line-color': colors.accent, 'line-width': 9, 'line-opacity': 0.35 } });
      m.addLayer({ id: 'edge', type: 'line', source: 'route', layout, paint: { 'line-color': colors.bg, 'line-width': 8 } });
      m.addLayer({ id: 'line', type: 'line', source: 'route', layout, paint: { 'line-color': colors.accent, 'line-width': 5 } });
      m.addLayer({ id: 'start', type: 'circle', source: 'start', paint: circle(colors.bg, colors.accent, 5) });
      m.addLayer({ id: 'end', type: 'circle', source: 'end', paint: circle(colors.accent, colors.bg, live ? 9 : 7) });
      update();
    });
    if (onPress) m.on('click', onPress);
    return () => m.remove();
  }, [dark, colors]);

  useEffect(update, [path, path.length, follow?.lat, follow?.lon, plan]);

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: colors.line }}>
      <View ref={box} style={{ flex: 1 }} />
      <MapCredit />
    </View>
  );
}
