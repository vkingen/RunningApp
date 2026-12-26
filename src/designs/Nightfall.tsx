import { useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useState } from 'react';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { PaceArea } from './drawings';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const start = mainAction(run);
  const pill = (label: string, name: string, onPress: () => void, flex = 1) => (
    <Tap key={name} label={name} onPress={onPress} style={[centre, { flex, height: 56, borderRadius: 28, backgroundColor: extra.a, paddingHorizontal: 14 }]}>
      <Small size={17} lines={1}>{label}</Small>
    </Tap>
  );
  const [route, music, steps] = choices(run);
  return (
    <Page open>
      <View style={{ flex: 1, paddingHorizontal: 22 }}>
        <Small style={{ textAlign: 'center' }} color={colors.soft}>{run.notice ?? run.headline}</Small>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={[centre, { flex: 1 }]}>
          <Big size={136} chars={4}>{run.week.km}</Big>
          <Small size={20} color={colors.soft}>of {run.week.goal} km this week</Small>
          <View style={{ width: 200, height: 3, borderRadius: 2, backgroundColor: 'rgba(244,230,214,0.2)', marginTop: 22 }}>
            <View style={{ width: `${run.week.part * 100}%`, height: 3, borderRadius: 2, backgroundColor: colors.accent }} />
          </View>
        </Tap>
        <View style={{ gap: 12 }}>
          <View style={[row, { gap: 12 }]}>
            {pill(run.route?.name ?? 'Route', `Route: ${route.side}`, route.onPress)}
            {pill(run.song?.title ?? 'Music', `Music: ${music.side}`, music.onPress)}
            {pill(run.steps.today ?? 'Steps', `Steps: ${steps.side}`, steps.onPress)}
          </View>
          <Tap label={start.label} onPress={start.onPress} style={[centre, { height: 104, borderRadius: 52, backgroundColor: extra.a }]}>
            <Big size={46} color={colors.accent} style={{ letterSpacing: 0 }}>{start.label}</Big>
          </Tap>
          <View style={[row, { gap: 12 }]}>{places(run).map((p) => pill(p.label, p.label, p.onPress))}</View>
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  const [wide, setWide] = useState(useWindowDimensions().width);
  return (
    <Page open>
      <View style={{ flex: 1 }} onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
        <Banner run={run} color={colors.ink} style={{ marginHorizontal: 22, backgroundColor: extra.a, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 12 }} />
        <View style={[centre, { flex: 1 }]}>
          <Big size={156} chars={4}>{run.distance}</Big>
          <Small size={20} color={colors.soft}>kilometres</Small>
        </View>
        <View style={[row, { paddingHorizontal: 16 }]}>
          {[{ label: 'Time', value: run.time }, ...run.stats.slice(0, 2)].map((s) => (
            <View key={s.label} accessible style={{ flex: 1, alignItems: 'center' }}>
              <Big size={40} chars={5}>{s.value}</Big>
              <Small size={16} color={colors.soft}>{s.label}</Small>
            </View>
          ))}
        </View>
        <PaceArea path={run.tracker?.path ?? []} width={wide} height={110} />
        <View style={{ paddingHorizontal: 22, paddingTop: 16, gap: 12 }}>
          <View style={[row, { gap: 12 }]}>
            {smallActions(run).map((a) => (
              <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, height: 56, borderRadius: 28, backgroundColor: extra.a }]}>
                <Small size={17} lines={1}>{a.label}</Small>
              </Tap>
            ))}
          </View>
          <View style={[row, { gap: 12 }]}>
            <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { width: run.paused ? 90 : 104, height: 104, borderRadius: 52, backgroundColor: run.listening ? colors.ink : extra.a }]}>
              <Icon name="mic" size={38} color={run.listening ? extra.a : colors.accent} />
            </Tap>
            <Tap label={main.label} onPress={main.onPress} style={[centre, { flex: 1, height: 104, borderRadius: 52, backgroundColor: extra.a }]}>
              <Big size={run.paused ? 25 : 40} color={colors.accent} style={{ letterSpacing: 0 }}>{main.label}</Big>
            </Tap>
            {run.paused && (
              <Tap label="Finish" onPress={run.finish} style={[centre, { flex: 1, height: 104, borderRadius: 52, backgroundColor: extra.a }]}>
                <Big size={25} style={{ letterSpacing: 0 }}>Finish</Big>
              </Tap>
            )}
          </View>
        </View>
      </View>
    </Page>
  );
}
