import { View } from 'react-native';
import { useLook } from '../theme';
import { Big, Small } from './kit';
import { panel } from './surfaces';

/** The three numbers of a finished run, in the style of the design. */
export function SummaryTop({ km, time, pace }: { km: string; time: string; pace: string }) {
  const look = useLook();
  const { colors, extra, design } = look;
  const two = [
    { label: 'Time', value: time },
    { label: 'Average /km', value: pace },
  ];
  if (design === 'tiles') {
    const tile = { borderRadius: 26, padding: 16, justifyContent: 'space-between' as const };
    return (
      <View style={{ flexDirection: 'row', gap: 10, height: 190, marginVertical: 14 }}>
        <View style={[tile, { flex: 1.7, backgroundColor: extra.c }]}>
          <Small color={extra.d}>km</Small>
          <Big size={64} chars={4.2} color={extra.d}>{km}</Big>
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          {two.map((s) => (
            <View key={s.label} style={[tile, { flex: 1, backgroundColor: colors.field, padding: 12 }]}>
              <Small size={14} lines={1}>{s.label}</Small>
              <Big size={27} chars={6}>{s.value}</Big>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (design === 'bands') {
    // Out to both edges, past the padding of the page
    return (
      <View style={{ marginHorizontal: -20, marginVertical: 14 }}>
        <View style={{ backgroundColor: colors.accent, paddingHorizontal: 24, paddingVertical: 10 }}>
          <Big size={108} chars={5} color={extra.b}>{km}</Big>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {two.map((s, i) => (
            <View key={s.label} style={{ flex: 1, alignItems: 'center', paddingVertical: 12, backgroundColor: i ? extra.c : extra.b }}>
              <Big size={34} chars={7}>{s.value}</Big>
              <Small size={15}>{s.label}</Small>
            </View>
          ))}
        </View>
      </View>
    );
  }
  const left = design === 'words';
  return (
    <View style={[{ marginVertical: 14 }, design === 'glass' && panel(look)]}>
      <Big size={left ? 142 : 108} chars={left ? 4.2 : 5} style={{ textAlign: left ? 'left' : 'center', marginLeft: left ? -7 : 0 }}>{km}</Big>
      <View style={{ flexDirection: 'row', justifyContent: left ? 'space-between' : 'space-evenly' }}>
        {two.map((s, i) => (
          <View key={s.label} style={{ alignItems: left ? (i ? 'flex-end' : 'flex-start') : 'center' }}>
            <Big size={left ? 44 : 34} chars={7}>{s.value}</Big>
            <Small size={15} color={colors.soft}>{s.label}</Small>
          </View>
        ))}
      </View>
    </View>
  );
}
