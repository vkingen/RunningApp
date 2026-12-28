import { View } from 'react-native';
import { useLook } from '../theme';
import { Big, Small } from './kit';
import { panel } from './surfaces';

/** The three numbers of a finished run, in the style of the design. */
export function SummaryTop({ km, time, pace, speed }: { km: string; time: string; pace: string; speed: string }) {
  const look = useLook();
  const { colors, extra, design } = look;
  const card = design === 'plum' || design === 'lilac';
  // Plum has a light card on dark, Lilac a dark one on light.
  const ink = design === 'plum' ? colors.onAccent : design === 'lilac' ? extra.c : colors.ink;
  const quiet = design === 'plum' ? '#575070' : design === 'lilac' ? extra.d : colors.soft;
  return (
    <View style={[{ marginVertical: 14 }, design !== 'dial' && panel(look), card && { backgroundColor: extra.a }]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Big size={96} chars={design === 'lilac' ? 4.2 : 5} color={design === 'mint' || design === 'amber' ? colors.accent : ink}>{km}</Big>
        <Small size={20} color={quiet}>km</Small>
      </View>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 6, justifyContent: 'space-between' }}>
        {[['Time', time], ['Average /km', pace], ['km/h', speed]].map(([label, value]) => (
          <View key={label}>
            <Big size={29} chars={7} color={ink}>{value}</Big>
            <Small size={15} color={quiet}>{label}</Small>
          </View>
        ))}
      </View>
    </View>
  );
}
