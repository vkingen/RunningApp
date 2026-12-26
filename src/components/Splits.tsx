import { Text, View } from 'react-native';
import type { Split } from '../lib/analysis';
import { formatPace } from '../lib/format';
import { themed, useLook } from '../theme';

const HIGH = 130;

/** Pace per kilometre. A longer or higher bar is a faster kilometre. */
export function Splits({ splits }: { splits: Split[] }) {
  const styles = useStyles();
  const look = useLook();
  const { colors, design, extra } = look;
  const speed = (s: Split) => s.metres / (s.ms / 1000);
  const whole = splits.filter((s) => s.metres === 1000);
  const fastest = Math.max(...splits.map(speed));
  const best = whole.length > 1 ? whole.reduce((a, b) => (speed(b) > speed(a) ? b : a)) : null;

  // Standing bars need room, so long runs get the list.
  if (design !== 'classic' && design !== 'dial' && splits.length <= 8) {
    // Kilometres are often nearly the same. Starting at 60% makes the difference visible.
    const height = (s: Split) => Math.max(14, ((speed(s) / fastest - 0.6) / 0.4) * HIGH);
    const quiet = { mint: extra.b, amber: extra.c, nightfall: '#7A6A66', plum: extra.c, lilac: colors.line }[design];
    return (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {splits.map((s) => (
          <View key={s.km} accessible accessibilityLabel={`${s.metres === 1000 ? `Kilometre ${s.km}` : `Last ${Math.round(s.metres)} metres`}, ${formatPace(speed(s))}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={{ width: '100%', maxWidth: 48, height: HIGH, justifyContent: 'flex-end' }}>
              <View style={{ height: height(s), borderRadius: 10, backgroundColor: s === best ? colors.accent : quiet }} />
            </View>
            <Text numberOfLines={1} style={styles.small}>{formatPace(speed(s))}</Text>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {splits.map((s) => (
        <View key={s.km} accessible style={styles.row}>
          <Text style={styles.km}>{s.metres === 1000 ? s.km : `${Math.round(s.metres)} m`}</Text>
          <Text style={styles.pace}>{formatPace(speed(s))}</Text>
          <View style={{ flex: 1 }}>
            <View style={[styles.bar, { width: `${(speed(s) / fastest) * 100}%` }, design === 'dial' && { height: s === best ? 14 : 5, borderRadius: 0 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  km: { fontFamily: fonts.text, fontSize: 16, color: colors.soft, width: 48 },
  pace: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, width: 48, fontVariant: ['tabular-nums'] },
  bar: { height: 14, backgroundColor: colors.accent, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  small: { fontFamily: fonts.text, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
}));
