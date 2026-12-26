import { View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type IconName, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

/** The strip at the bottom. One item can be lit. */
function Bar({ items, lit }: { items: { label: string; icon: IconName; onPress: () => void }[]; lit?: string }) {
  const { colors, extra } = useLook();
  return (
    <View style={[row, { backgroundColor: extra.a, borderRadius: 22, borderWidth: 1, borderColor: extra.b, height: 78 }]}>
      {items.map((i) => (
        <Tap key={i.label} label={i.label} onPress={i.onPress} style={[centre, { flex: 1, height: 76, gap: 3, borderRadius: 20 }, i.label === lit && { backgroundColor: extra.b }]}>
          {i.label === lit && <View style={{ position: 'absolute', top: 0, width: 30, height: 3, borderRadius: 2, backgroundColor: colors.accent }} />}
          <Icon name={i.icon} size={25} color={i.label === lit ? colors.accent : colors.ink} />
          <Small size={14} color={i.label === lit ? colors.accent : colors.soft}>{i.label}</Small>
        </Tap>
      ))}
    </View>
  );
}

const panelStyle = (extra: { a: string; b: string }): ViewStyle => ({ backgroundColor: extra.a, borderRadius: 26, borderWidth: 1, borderColor: extra.b, padding: 20 });

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const [route, music, steps] = choices(run);
  const start = mainAction(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 18, gap: 14 }}>
        <View style={[row, { backgroundColor: extra.a, borderRadius: 18, padding: 5 }]}>
          {[{ label: 'Free run', on: !run.route, onPress: run.route ? run.clearRoute : run.onRoute }, { label: 'On a route', on: !!run.route, onPress: run.onRoute }].map((t) => (
            <Tap key={t.label} label={t.label} onPress={t.onPress} style={[centre, { flex: 1, height: 48, borderRadius: 14 }, t.on && { backgroundColor: extra.b }]}>
              <Small bold={t.on} size={17} color={t.on ? colors.accent : colors.soft}>{t.label}</Small>
            </Tap>
          ))}
        </View>
        <Small style={{ textAlign: 'center' }} color={colors.soft}>{run.notice ?? run.headline}</Small>
        <View style={{ flex: 1, gap: 10 }}>
          <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={[panelStyle(extra), { flex: 1.25, justifyContent: 'space-between' }]}>
            <Small color={colors.soft}>This week</Small>
            <View style={[row, { alignItems: 'baseline', gap: 8 }]}>
              <Big size={88} chars={5}>{run.week.km}</Big>
              <Small size={20} color={colors.soft}>of {run.week.goal} km</Small>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: extra.b, marginBottom: 22 }}>
              <View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, run.week.part * 100)}%`, backgroundColor: colors.accent }} />
            </View>
          </Tap>
          <View style={[panelStyle(extra), { flex: 1, justifyContent: 'flex-end', gap: 6 }]}>
            {[route, steps].map((c) => (
              <Tap key={c.label} label={`${c.label}: ${c.side}`} onPress={c.onPress} style={[row, { minHeight: 48, gap: 14 }]}>
                <Icon name={c.icon} size={24} color={colors.accent} />
                <Small size={18} style={{ flex: 1 }}>{c.label}</Small>
                <Small bold size={17} lines={1} style={{ maxWidth: 170 }}>{c.side}</Small>
              </Tap>
            ))}
          </View>
          {/* Sits where the two panels meet */}
          <Tap label={`Music: ${music.side}`} onPress={music.onPress} style={[centre, { position: 'absolute', alignSelf: 'center', top: '55.5%', marginTop: -38, width: 76, height: 76, borderRadius: 38, backgroundColor: extra.b, borderWidth: 6, borderColor: colors.bg }]}>
            <Icon name="music" size={28} color={colors.accent} />
          </Tap>
        </View>
        <Tap label={start.label} onPress={start.onPress} style={[centre, { height: 84, borderRadius: 22, backgroundColor: colors.accent }]}>
          <Big size={34} color={colors.onAccent}>{start.label}</Big>
        </Tap>
        <Bar items={places(run)} />
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 18, gap: 14 }}>
        <Banner run={run} color={colors.ink} style={{ backgroundColor: extra.b, borderRadius: 18, padding: 14 }} />
        <View style={{ flex: 1, gap: 10 }}>
          <View style={[panelStyle(extra), { flex: 1 }]}>
            <Small color={colors.soft} size={18}>Distance</Small>
            <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 26 }}>
              <Big size={128} chars={4.1} color={colors.accent} style={{ textAlign: 'center' }}>{run.distance}</Big>
            </View>
          </View>
          <View style={[panelStyle(extra), { flex: 1, justifyContent: 'flex-end' }]}>
            <Big size={76} chars={5.2} style={{ textAlign: 'center' }}>{run.time}</Big>
            <View style={[row, { marginTop: 14 }]}>
              {run.stats.map((s) => (
                <View key={s.label} accessible style={{ flex: 1, alignItems: 'center' }}>
                  <Big size={30} chars={5}>{s.value}</Big>
                  <Small size={15} color={colors.soft}>{s.label}</Small>
                </View>
              ))}
            </View>
          </View>
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -48, width: 96, height: 96, borderRadius: 48, borderWidth: 6, borderColor: colors.bg, backgroundColor: run.listening ? colors.accent : extra.b }]}>
            <Icon name="mic" size={38} color={run.listening ? colors.onAccent : colors.accent} />
          </Tap>
        </View>
        <View style={[row, { gap: 10 }]}>
          <Tap label={main.label} onPress={main.onPress} style={[centre, { flex: 1, height: 88, borderRadius: 22, backgroundColor: colors.accent }]}>
            <Big size={34} color={colors.onAccent}>{main.label}</Big>
          </Tap>
          {run.paused && (
            <Tap label="Finish" onPress={run.finish} style={[centre, { flex: 1, height: 88, borderRadius: 22, backgroundColor: extra.b }]}>
              <Big size={34}>Finish</Big>
            </Tap>
          )}
        </View>
        <Bar items={smallActions(run)} lit={run.talking ? 'Music up' : undefined} />
      </View>
    </Page>
  );
}
