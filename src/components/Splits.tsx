import { Text, View } from 'react-native';
import type { Split } from '../lib/analysis';
import { formatPace } from '../lib/format';
import { themed } from '../theme';

/** Pace per kilometre. A longer bar is a faster kilometre. */
export function Splits({ splits }: { splits: Split[] }) {
  const styles = useStyles();
  const speed = (s: Split) => s.metres / (s.ms / 1000);
  const fastest = Math.max(...splits.map(speed));
  return (
    <View style={{ gap: 6 }}>
      {splits.map((s) => (
        <View key={s.km} accessible style={styles.row}>
          <Text style={styles.km}>{s.metres === 1000 ? s.km : `${Math.round(s.metres)} m`}</Text>
          <Text style={styles.pace}>{formatPace(speed(s))}</Text>
          <View style={{ flex: 1 }}>
            <View style={[styles.bar, { width: `${(speed(s) / fastest) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  km: { fontFamily: fonts.text, fontSize: 16, color: colors.soft, width: 48 },
  pace: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, width: 48, fontVariant: ['tabular-nums'] },
  bar: { height: 14, backgroundColor: colors.accent, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
}));
