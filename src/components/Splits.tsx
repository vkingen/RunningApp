import { Text, View } from 'react-native';
import { pressedIn } from '../designs/surfaces';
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
  if ((design === 'soft' || design === 'tiles') && splits.length <= 8) {
    // Kilometres are often nearly the same. Starting at 60% makes the difference visible.
    const height = (s: Split) => Math.max(14, ((speed(s) / fastest - 0.6) / 0.4) * (HIGH - 16));
    return (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {splits.map((s) => (
          <View key={s.km} accessible accessibilityLabel={`${s.metres === 1000 ? `Kilometre ${s.km}` : `Last ${Math.round(s.metres)} metres`}, ${formatPace(speed(s))}`} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View style={[{ width: '100%', maxWidth: 48, height: HIGH, borderRadius: 20, justifyContent: 'flex-end', padding: design === 'soft' ? 7 : 0 }, design === 'soft' && pressedIn(look)]}>
              <View style={{ height: height(s), borderRadius: 14, backgroundColor: s === best ? (design === 'soft' ? colors.accent : extra.a) : design === 'soft' ? '#8B6A5B' : extra.b }} />
            </View>
            <Text numberOfLines={1} style={styles.small}>{formatPace(speed(s))}</Text>
          </View>
        ))}
      </View>
    );
  }
  const plain = design === 'words';
  return (
    <View style={{ gap: design === 'bands' ? 4 : 6 }}>
      {splits.map((s) => (
        <View key={s.km} accessible style={[styles.row, plain && { justifyContent: 'space-between' }]}>
          <Text style={[styles.km, plain && styles.word, plain && s === best && { color: colors.accent }]}>{s.metres === 1000 ? s.km : `${Math.round(s.metres)} m`}</Text>
          <Text style={[styles.pace, plain && styles.word, plain && s === best && { color: colors.accent }]}>{formatPace(speed(s))}</Text>
          {!plain && (
            <View style={{ flex: 1 }}>
              <View
                style={[
                  styles.bar,
                  { width: `${(speed(s) / fastest) * 100}%` },
                  design === 'bands' && { height: 34, borderTopRightRadius: 0, borderBottomRightRadius: 0, backgroundColor: s === best ? extra.a : extra.d },
                  design === 'glass' && { height: 8, borderRadius: 4, backgroundColor: s === best ? '#FFB15C' : colors.accent },
                  design === 'outline' && { height: s === best ? 4 : 1.5, borderRadius: 0, backgroundColor: s === best ? colors.accent : colors.ink },
                ]}
              />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  km: { fontFamily: fonts.text, fontSize: 16, color: colors.soft, width: 48 },
  pace: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, width: 48, fontVariant: ['tabular-nums'] },
  word: { fontFamily: fonts.textBold, fontSize: 26, color: colors.ink, width: 'auto' },
  bar: { height: 14, backgroundColor: colors.accent, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  small: { fontFamily: fonts.text, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
}));
