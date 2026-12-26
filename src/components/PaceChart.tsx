import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { PacePoint } from '../lib/analysis';
import { formatPace } from '../lib/format';
import { themed, useLook } from '../theme';

const H = 150;
const LEFT = 44;

/** Faster is higher. Slide a finger along it to read the pace at any point. */
export function PaceChart({ series, average }: { series: PacePoint[]; average: number }) {
  const styles = useStyles();
  const { colors } = useLook();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (series.length < 2) return null;

  // Leave out extremes such as a stop, so the running itself stays readable.
  const speeds = series.map((p) => p.speed);
  const low = Math.max(Math.min(...speeds), average * 0.65) * 0.97;
  const high = Math.min(Math.max(...speeds), average * 1.6) * 1.03;
  const end = series[series.length - 1].d + series[0].d;
  const x = (d: number) => LEFT + (d / end) * (width - LEFT - 6);
  const y = (v: number) => 6 + (1 - (Math.min(high, Math.max(low, v)) - low) / (high - low)) * (H - 12);
  const line = series.map((p, i) => `${i ? 'L' : 'M'} ${x(p.d)} ${y(p.speed)}`).join(' ');

  // Lines at round paces: every 15, 30, 60… seconds, whichever gives at most four.
  const [fast, slow] = [1000 / high, 1000 / low];
  const gap = [15, 30, 60, 120, 300].find((g) => (slow - fast) / g <= 4) ?? 600;
  const ticks: number[] = [];
  for (let s = Math.ceil(fast / gap) * gap; s <= slow; s += gap) ticks.push(s);

  const pick = (px: number) => {
    const d = ((px - LEFT) / (width - LEFT - 6)) * end;
    setPicked(series.reduce((best, p, i) => (Math.abs(p.d - d) < Math.abs(series[best].d - d) ? i : best), 0));
  };
  const point = picked === null ? null : series[picked];

  return (
    <View>
      <Text style={styles.readout}>
        {point ? `${formatPace(point.speed)} /km at ${(point.d / 1000).toFixed(1)} km` : `Average ${formatPace(average)} /km`}
      </Text>
      <View
        accessible
        accessibilityLabel={`Pace over the run. Average ${formatPace(average)} per kilometre.`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setPicked(null)}
        onResponderTerminate={() => setPicked(null)}
        style={{ height: H }}
      >
        {width > 0 && (
          <View pointerEvents="none">
            <Svg width={width} height={H}>
              {ticks.map((s) => (
                <Line key={s} x1={LEFT} x2={width} y1={y(1000 / s)} y2={y(1000 / s)} stroke={colors.line} strokeWidth={1} />
              ))}
              <Line
                x1={LEFT} x2={width} y1={y(average)} y2={y(average)}
                stroke={colors.soft} strokeWidth={1.5} strokeDasharray={[6, 4]}
              />
              <Path d={`${line} L ${x(series[series.length - 1].d)} ${H} L ${x(series[0].d)} ${H} Z`} fill={colors.accent} fillOpacity={0.1} />
              <Path d={line} stroke={colors.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              {point && (
                <>
                  <Line x1={x(point.d)} x2={x(point.d)} y1={0} y2={H} stroke={colors.soft} strokeWidth={1} />
                  <Circle cx={x(point.d)} cy={y(point.speed)} r={5} fill={colors.accent} stroke={colors.bg} strokeWidth={2} />
                </>
              )}
            </Svg>
            {ticks.map((s) => (
              <Text key={s} style={[styles.tick, { top: y(1000 / s) - 9 }]}>
                {formatPace(1000 / s)}
              </Text>
            ))}
          </View>
        )}
      </View>
      <View style={styles.axis}>
        <Text style={styles.label}>0</Text>
        <Text style={styles.label}>{(end / 1000).toFixed(1)} km</Text>
      </View>
    </View>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  readout: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink, marginBottom: 8 },
  tick: { position: 'absolute', left: 0, fontFamily: fonts.text, fontSize: 13, lineHeight: 18, color: colors.soft, fontVariant: ['tabular-nums'] },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: LEFT, marginTop: 4 },
  label: { fontFamily: fonts.text, fontSize: 13, color: colors.soft },
}));
