import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Place } from '../lib/geo';
import type { PathPoint } from '../lib/types';
import { useLook } from '../theme';

/** Faint streets behind the route. They are only decoration; the real ones are on the map. */
function streets(w: number, h: number) {
  let d = '';
  for (let x = -h; x < w + h; x += 46) d += `M${x} 0L${x + h * 0.5} ${h}`;
  for (let y = -w; y < h + w; y += 52) d += `M0 ${y + w * 0.42}L${w} ${y}`;
  return d;
}

/** The route so far, drawn as one line that grows while you run. A planned route is the thin line under it. */
export function LiveLine({ path, plan, width, height }: { path: Place[]; plan?: Place[]; width: number; height: number }) {
  const { colors, extra } = useLook();
  const all = plan?.length ? [...plan, ...path] : path;
  const cos = Math.cos(((all[0]?.lat ?? 0) * Math.PI) / 180);
  const xs = all.map((p) => p.lon * cos);
  const ys = all.map((p) => -p.lat);
  const box = all.length ? { x: Math.min(...few(xs)), y: Math.min(...few(ys)), w: 0, h: 0 } : { x: 0, y: 0, w: 0, h: 0 };
  box.w = all.length ? Math.max(...few(xs)) - box.x : 0;
  box.h = all.length ? Math.max(...few(ys)) - box.y : 0;
  const room = 30;
  // Never closer than about 300 metres across, or the first steps would jump around.
  const scale = Math.min((width - room * 2) / Math.max(box.w, 0.0027), (height - room * 2) / Math.max(box.h, 0.0027));
  const at = (p: Place) => ({
    x: width / 2 + (p.lon * cos - box.x - box.w / 2) * scale,
    y: height / 2 + (-p.lat - box.y - box.h / 2) * scale,
  });
  const line = (points: Place[]) =>
    few(points).map(at).map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('');
  const last = path.length ? at(path[path.length - 1]) : { x: width / 2, y: height / 2 };
  return (
    <Svg width={width} height={height}>
      <Path d={streets(width, height)} stroke={extra.c} strokeWidth={5} fill="none" />
      {plan && plan.length > 1 && <Path d={line(plan)} stroke={colors.soft} strokeWidth={2} strokeDasharray={[5, 5]} fill="none" />}
      {path.length > 1 && <Path d={line(path)} stroke={colors.accent} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" fill="none" />}
      <Circle cx={last.x} cy={last.y} r={13} fill={colors.accent} opacity={0.28} />
      <Circle cx={last.x} cy={last.y} r={6} fill={colors.accent} />
    </Svg>
  );
}

/** At most about 250 of them, always with the last one. A long run has thousands of points. */
function few<T>(list: T[]) {
  const step = Math.ceil(list.length / 250);
  return step <= 1 ? list : list.filter((_, i) => i % step === 0 || i === list.length - 1);
}

/** Speed over the last two kilometres. Higher is faster. */
export function PaceArea({ path, width, height, children }: { path: PathPoint[]; width: number; height: number; children?: ReactNode }) {
  const { colors } = useLook();
  const end = path[path.length - 1];
  const from = end ? Math.max(0, end.d - 2000) : 0;
  const speeds: number[] = [];
  if (end && end.d - from > 100) {
    let i = path.findIndex((p) => p.d >= from);
    for (let k = 1; k <= 24; k++) {
      const to = from + ((end.d - from) * k) / 24;
      const a = path[i];
      while (i < path.length - 1 && path[i].d < to) i++;
      const ms = path[i].moving - a.moving;
      speeds.push(ms > 0 ? ((path[i].d - a.d) / ms) * 1000 : (speeds[speeds.length - 1] ?? 0));
    }
  }
  const top = Math.max(...speeds, 0.1);
  const low = Math.min(...speeds) * 0.7;
  const y = (v: number) => height - 4 - ((v - low) / Math.max(0.1, top - low)) * (height - 12);
  const line = speeds.map((v, i) => `${i ? 'L' : 'M'}${((i / 23) * width).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.accent} stopOpacity={0.75} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {line ? (
          <>
            <Path d={`${line}L${width} ${height}L0 ${height}Z`} fill="url(#area)" />
            <Path d={line} stroke={colors.accent} strokeWidth={2} strokeLinejoin="round" fill="none" />
          </>
        ) : (
          <Path d={`M0 ${height - 4}H${width}`} stroke={colors.accent} strokeWidth={2} fill="none" opacity={0.5} />
        )}
      </Svg>
      {children}
    </View>
  );
}

/** A ring that fills up from the top. */
export function Ring({ size, part, thick, track, children }: { size: number; part: number; thick: number; track: string; children?: ReactNode }) {
  const { colors } = useLook();
  const r = (size - thick) / 2;
  const round = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={thick} />
        {part > 0.005 && (
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.accent} strokeWidth={thick} strokeLinecap="round" strokeDasharray={[round * Math.min(1, part), round]} />
        )}
      </Svg>
      {children}
    </View>
  );
}

/** Three quarters of a circle in ticks, with a needle at `part`. */
export function Gauge({ size, part, children }: { size: number; part: number; children?: ReactNode }) {
  const { colors, extra } = useLook();
  const TICKS = 60;
  const c = size / 2;
  const tick = (i: number, inner: number, outer: number) => {
    const a = ((135 + (i / TICKS) * 270) * Math.PI) / 180;
    return `M${(c + Math.cos(a) * inner).toFixed(1)} ${(c + Math.sin(a) * inner).toFixed(1)}L${(c + Math.cos(a) * outer).toFixed(1)} ${(c + Math.sin(a) * outer).toFixed(1)}`;
  };
  const at = Math.min(1, Math.max(0, part)) * TICKS;
  const list = [...Array(TICKS + 1).keys()];
  const long = (i: number) => (i % 6 === 0 ? 24 : 15);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Path d={list.filter((i) => i > at).map((i) => tick(i, c - 2 - long(i), c - 2)).join('')} stroke={extra.b} strokeWidth={2.5} fill="none" />
        <Path d={list.filter((i) => i <= at).map((i) => tick(i, c - 2 - long(i), c - 2)).join('')} stroke={colors.ink} strokeWidth={3} fill="none" />
        <Path d={tick(at, c - 38, c)} stroke={extra.c} strokeWidth={6} strokeLinecap="round" fill="none" />
      </Svg>
      {children}
    </View>
  );
}
