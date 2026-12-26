import { View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { Gauge } from './drawings';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export function Ready({ run }: RunView) {
  const { colors } = useLook();
  const start = mainAction(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'space-between' }}>
        <View style={[row, { justifyContent: 'space-between' }]}>
          <Small>{run.notice ?? run.headline}</Small>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Gauge size={316} part={run.week.part}>
            <Tap label={start.label} onPress={start.onPress} style={[centre, { width: 196, height: 196, borderRadius: 98, backgroundColor: colors.accent }]}>
              <Big size={46} chars={6} color={colors.onAccent}>{start.label}</Big>
            </Tap>
          </Gauge>
          <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ alignItems: 'center', marginTop: -26 }}>
            <Big size={40}>{run.week.km}</Big>
            <Small color={colors.soft}>of {run.week.goal} km this week</Small>
          </Tap>
        </View>
        <View>
          {choices(run).map((c) => (
            <Tap key={c.label} label={`${c.label}: ${c.side}`} onPress={c.onPress} style={[row, { minHeight: 58, borderTopWidth: 1.5, borderColor: colors.line, justifyContent: 'space-between', gap: 20 }]}>
              <Small bold size={19}>{c.label}</Small>
              <Small size={17} color={colors.soft} lines={1} style={{ flexShrink: 1 }}>{c.side}</Small>
            </Tap>
          ))}
          <View style={[row, { borderTopWidth: 1.5, borderColor: colors.ink }]}>
            {places(run).map((p) => (
              <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { flex: 1, height: 60 }]}>
                <Small bold size={18}>{p.label}</Small>
              </Tap>
            ))}
          </View>
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'space-between' }}>
        <View style={{ minHeight: 58, justifyContent: 'center' }}>
          <Banner run={run} color={colors.ink} />
        </View>
        <View style={{ alignItems: 'center' }}>
          {/* The gauge goes round once every kilometre. */}
          <Gauge size={316} part={run.kmPart}>
            <Big size={92} chars={4}>{run.distance}</Big>
            <Small size={18} color={colors.soft}>kilometres</Small>
          </Gauge>
          <Big size={62} chars={7} style={{ marginTop: -44 }}>{run.time}</Big>
        </View>
        <View style={[row, { borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: colors.line, paddingVertical: 12 }]}>
          {run.stats.map((s) => (
            <View key={s.label} accessible style={{ flex: 1, alignItems: 'center' }}>
              <Big size={36} chars={5}>{s.value}</Big>
              <Small size={15} color={colors.soft}>{s.label}</Small>
            </View>
          ))}
        </View>
        <View style={[row, { gap: 14, justifyContent: 'center' }]}>
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { width: 104, height: 104, borderRadius: 52, borderWidth: 3, borderColor: colors.ink, backgroundColor: run.listening ? extra.a : 'transparent' }]}>
            <Icon name="mic" size={40} color={run.listening ? extra.c : colors.ink} />
          </Tap>
          <Tap label={main.label} onPress={main.onPress} style={[centre, { width: 104, height: 104, borderRadius: 52, backgroundColor: colors.accent }]}>
            <Icon name={main.icon} size={42} color={colors.onAccent} />
          </Tap>
          {run.paused && (
            <Tap label="Finish" onPress={run.finish} style={[centre, { width: 80, height: 104 }]}>
              <Icon name="stop" size={36} color={extra.c} />
              <Small bold color={extra.c}>Finish</Small>
            </Tap>
          )}
        </View>
        <View style={row}>
          {smallActions(run).map((a) => (
            <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, height: 54 }]}>
              <Small bold size={18}>{a.label}</Small>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}
