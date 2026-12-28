import { View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type IconName, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };
/** Text on the lavender card that matters less */
const ON_CARD = '#575070';

/** One line of the list. The lit one is what you do next. */
function Line({ icon, label, side, onPress, lit = false }: { icon: IconName; label: string; side?: string; onPress: () => void; lit?: boolean }) {
  const { colors, extra } = useLook();
  return (
    <Tap label={side ? `${label}: ${side}` : label} onPress={onPress} style={[row, { gap: 14, height: lit ? 92 : 62, borderRadius: 22, paddingHorizontal: 14 }, lit && { backgroundColor: extra.c, marginHorizontal: -6, paddingHorizontal: 20 }]}>
      <View style={[centre, { width: lit ? 56 : 42, height: lit ? 56 : 42, borderRadius: 28, backgroundColor: lit ? extra.a : extra.b }]}>
        <Icon name={icon} size={lit ? 28 : 21} color={lit ? colors.onAccent : colors.ink} />
      </View>
      {lit ? <Big size={34} style={{ flex: 1 }}>{label}</Big> : <Small bold size={18} style={{ flex: 1 }}>{label}</Small>}
      {!!side && <Small size={16} color={colors.soft} lines={1} style={{ maxWidth: 170 }}>{side}</Small>}
      {lit && <Icon name="go" size={30} color={colors.ink} />}
    </Tap>
  );
}

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const start = mainAction(run);
  const [route, music, steps] = choices(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20, gap: 14 }}>
        <View style={[row, { justifyContent: 'space-between' }]}>
          <Big size={30}>Ready to run</Big>
          <View style={[row, { gap: 10 }]}>
            {places(run).slice(2).map((p) => (
              <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { width: 48, height: 48, borderRadius: 24, backgroundColor: extra.a }]}>
                <Icon name={p.icon} size={22} color={colors.onAccent} />
              </Tap>
            ))}
          </View>
        </View>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ flex: 1, minHeight: 170, borderRadius: 28, backgroundColor: extra.a, padding: 22, justifyContent: 'space-between' }}>
          <Small size={18} color={ON_CARD}>This week</Small>
          <Big size={112} chars={4.4} color={colors.onAccent}>{run.week.km}</Big>
          <View style={[row, { gap: 12 }]}>
            <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: '#BFB9CE' }}>
              <View style={{ width: `${run.week.part * 100}%`, height: 10, borderRadius: 5, backgroundColor: colors.onAccent }} />
            </View>
            <Small size={17} color={ON_CARD}>{run.week.goal} km</Small>
          </View>
        </Tap>
        <View>
          <Line {...route} />
          <Line {...start} icon="play" lit />
          <Line {...music} />
          <Line {...steps} />
          <Line {...places(run)[0]} />
        </View>
        <Small style={{ textAlign: 'center' }} color={colors.soft}>{run.notice ?? run.headline}</Small>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20, gap: 14 }}>
        <Banner run={run} color={colors.ink} style={{ backgroundColor: extra.b, borderRadius: 20, padding: 14 }} />
        <View style={{ flex: 1, borderRadius: 28, backgroundColor: extra.a, padding: 22, justifyContent: 'space-between' }}>
          <Small size={18} color={ON_CARD}>Kilometres</Small>
          <Big size={142} chars={4.05} color={colors.onAccent} style={{ marginLeft: -4 }}>{run.distance}</Big>
          <Big size={58} chars={7} color={colors.onAccent}>{run.time}</Big>
        </View>
        <View style={row}>
          {run.stats.map((s) => (
            <View key={s.label} accessible style={{ flex: 1, paddingLeft: 4 }}>
              <Big size={36} chars={5}>{s.value}</Big>
              <Small size={16} color={colors.soft}>{s.label}</Small>
            </View>
          ))}
        </View>
        <View style={{ gap: 8 }}>
          <Line icon="mic" label={run.listening ? 'Listening' : 'Speak'} onPress={run.speak} lit />
          <View style={[row, { gap: 8 }]}>
            <Tap label={main.label} onPress={main.onPress} style={[centre, row, { flex: 1, height: 76, borderRadius: 22, backgroundColor: extra.a, gap: 10 }]}>
              <Icon name={main.icon} size={26} color={colors.onAccent} />
              <Big size={26} color={colors.onAccent}>{main.label}</Big>
            </Tap>
            {run.paused && (
              <Tap label="Finish" onPress={run.finish} style={[centre, { flex: 1, height: 76, borderRadius: 22, backgroundColor: extra.b }]}>
                <Big size={26}>Finish</Big>
              </Tap>
            )}
          </View>
          <View style={[row, { gap: 8 }]}>
            {smallActions(run).map((a) => (
              <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, row, { flex: 1, height: 58, gap: 8, borderRadius: 20, backgroundColor: extra.b }]}>
                <Icon name={a.icon} size={20} color={colors.ink} />
                <Small bold size={16}>{a.label}</Small>
              </Tap>
            ))}
          </View>
        </View>
      </View>
    </Page>
  );
}
