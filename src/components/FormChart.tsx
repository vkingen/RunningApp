import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { formatDuration, formatShortDate } from '../lib/format';
import { themed, useLook } from '../theme';

const W = 320;
const H = 110;

/** Estimated time over one distance, week by week. Higher is faster. Tap a week to read it. */
export function FormChart({ points, goalMs }: { points: { t: number; ms: number | null }[]; goalMs: number | null }) {
  const styles = useStyles();
  const { colors } = useLook();
  const known = points.map((p, i) => ({ ...p, i })).filter((p): p is { t: number; ms: number; i: number } => p.ms !== null);
  const [picked, setPicked] = useState(points.length - 1);
  if (known.length < 2) return null;
  const all = [...known.map((p) => p.ms), ...(goalMs ? [goalMs] : [])];
  const fast = Math.min(...all);
  const slow = Math.max(...all, fast * 1.03);
  const x = (i: number) => 10 + (i / (points.length - 1)) * (W - 20);
  const y = (ms: number) => 12 + ((ms - fast) / (slow - fast)) * (H - 24);
  const chosen = points[picked];
  return (
    <View>
      <Text style={styles.readout}>
        {formatShortDate(chosen.t)}: {chosen.ms === null ? 'not enough runs' : formatDuration(chosen.ms)}
      </Text>
      <View style={{ width: '100%', aspectRatio: W / H }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {goalMs && <Line x1={0} x2={W} y1={y(goalMs)} y2={y(goalMs)} stroke={colors.soft} strokeWidth={1.5} strokeDasharray={[6, 4]} />}
          <Path d={known.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.ms)}`).join('')} stroke={colors.accent} strokeWidth={2.5} fill="none" />
          {known.map((p) => (
            <Circle key={p.i} cx={x(p.i)} cy={y(p.ms)} r={p.i === picked ? 7 : 4} fill={colors.accent} />
          ))}
        </Svg>
        <View style={styles.touch}>
          {points.map((p, i) => (
            <Pressable key={p.t} accessibilityRole="button" accessibilityLabel={`Week of ${formatShortDate(p.t)}`} onPress={() => setPicked(i)} style={{ flex: 1 }} />
          ))}
        </View>
      </View>
      <View style={styles.axis}>
        <Text style={styles.label}>{formatShortDate(points[0].t)}</Text>
        <Text style={styles.label}>{goalMs ? 'Higher is faster. Dashed line: goal' : 'Higher is faster'}</Text>
      </View>
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  readout: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink, marginBottom: 8 },
  touch: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  label: { fontFamily: fonts.text, fontSize: 13, color: colors.soft },
}));
