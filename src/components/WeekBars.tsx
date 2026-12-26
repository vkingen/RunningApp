import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import type { Total } from '../lib/analysis';
import { formatDistance, formatDuration, formatShortDate } from '../lib/format';
import { themed, useLook } from '../theme';

const H = 130;

/** Kilometres per week. Tap a week to read it. */
export function WeekBars({ weeks, goalKm }: { weeks: Total[]; goalKm: number }) {
  const styles = useStyles();
  const { colors } = useLook();
  const [picked, setPicked] = useState(weeks.length - 1);
  const top = Math.max(goalKm * 1000, ...weeks.map((w) => w.distanceM)) * 1.05;
  const week = weeks[picked];
  return (
    <View>
      <Text style={styles.readout}>
        {picked === weeks.length - 1 ? 'This week' : `Week of ${formatShortDate(week.start)}`}: {formatDistance(week.distanceM)} km
        {week.runs > 0 && ` in ${week.runs} ${week.runs === 1 ? 'run' : 'runs'}, ${formatDuration(week.movingMs)}`}
      </Text>
      <View style={styles.plot}>
        {weeks.map((w, i) => (
          <Pressable
            key={w.start}
            accessibilityRole="button"
            accessibilityLabel={`Week of ${formatShortDate(w.start)}, ${formatDistance(w.distanceM)} kilometres`}
            onPress={() => setPicked(i)}
            style={styles.slot}
          >
            <View style={[styles.bar, { height: (w.distanceM / top) * H, opacity: i === picked ? 1 : 0.45 }]} />
          </Pressable>
        ))}
        <View pointerEvents="none" style={[styles.goal, { bottom: ((goalKm * 1000) / top) * H - 1 }]}>
          <Svg width="100%" height={2}>
            <Line x1="0" x2="100%" y1={1} y2={1} stroke={colors.soft} strokeWidth={1.5} strokeDasharray={[6, 4]} />
          </Svg>
        </View>
      </View>
      <View style={styles.axis}>
        <Text style={styles.label}>{formatShortDate(weeks[0].start)}</Text>
        <Text style={styles.label}>Dashed line: goal, {goalKm} km</Text>
      </View>
    </View>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  readout: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink, marginBottom: 12 },
  plot: { height: H, flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 22, backgroundColor: colors.accent, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  goal: { position: 'absolute', left: 0, right: 0, height: 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  label: { fontFamily: fonts.text, fontSize: 13, color: colors.soft },
}));
