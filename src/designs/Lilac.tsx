import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLook } from '../theme';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

/** Numbers on the light part, buttons in the dark sheet. */
function Halves({ top, sheet }: { top: ReactNode; sheet: ReactNode }) {
  const { colors, extra } = useLook();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 12 }}>
      <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: 18 }}>{top}</View>
      <View style={{ backgroundColor: extra.a, borderTopLeftRadius: 34, borderTopRightRadius: 34, padding: 20, paddingBottom: insets.bottom + 18, gap: 14 }}>{sheet}</View>
    </View>
  );
}

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const start = mainAction(run);
  return (
    <Halves
      top={
        <>
          <Small color={colors.soft}>{run.notice ?? run.headline}</Small>
          <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ flex: 1, justifyContent: 'center' }}>
            <Big size={148} chars={3.9} style={{ marginLeft: -5 }}>{run.week.km}</Big>
            <Small size={21} color={colors.soft}>of {run.week.goal} km this week</Small>
            <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.line, marginTop: 20 }}>
              <View style={{ width: `${run.week.part * 100}%`, height: 12, borderRadius: 6, backgroundColor: colors.accent }} />
            </View>
          </Tap>
        </>
      }
      sheet={
        <>
          <View style={[row, { gap: 10 }]}>
            {choices(run).map((c) => (
              <Tap key={c.label} label={`${c.label}: ${c.side}`} onPress={c.onPress} style={{ flex: 1, height: 104, borderRadius: 22, backgroundColor: extra.b, padding: 14, justifyContent: 'space-between' }}>
                <Icon name={c.icon} size={24} color={extra.c} />
                <View>
                  <Small bold size={16} color={extra.c}>{c.label}</Small>
                  <Small size={13} color={extra.d} lines={1}>{c.side}</Small>
                </View>
              </Tap>
            ))}
          </View>
          <Tap label={start.label} onPress={start.onPress} style={[centre, { height: 100, borderRadius: 28, backgroundColor: extra.c }]}>
            <Big size={38} color={extra.a}>{start.label}</Big>
          </Tap>
          <View style={row}>
            {places(run).map((p) => (
              <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { flex: 1, height: 48 }]}>
                <Small bold size={17} color={extra.c}>{p.label}</Small>
              </Tap>
            ))}
          </View>
        </>
      }
    />
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  return (
    <Halves
      top={
        <>
          <View style={{ minHeight: 56, justifyContent: 'center' }}>
            <Banner run={run} color={colors.ink} />
          </View>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Big size={150} chars={3.6} style={{ marginLeft: -5 }}>{run.distance}</Big>
            <Small size={21} color={colors.soft}>kilometres</Small>
          </View>
          <View style={row}>
            {[{ label: 'Time', value: run.time }, ...run.stats.slice(0, 2)].map((s) => (
              <View key={s.label} accessible style={{ flex: 1 }}>
                <Big size={32} chars={5}>{s.value}</Big>
                <Small size={16} color={colors.soft}>{s.label}</Small>
              </View>
            ))}
          </View>
        </>
      }
      sheet={
        <>
          <View style={[row, { gap: 10 }]}>
            {smallActions(run).map((a) => (
              <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, height: 68, borderRadius: 20, backgroundColor: extra.b, gap: 2 }]}>
                <Icon name={a.icon} size={22} color={extra.c} />
                <Small bold size={14} color={extra.c}>{a.label}</Small>
              </Tap>
            ))}
          </View>
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, row, { gap: 14, height: 112, borderRadius: 28, backgroundColor: run.listening ? extra.b : extra.c }]}>
            <Icon name="mic" size={38} color={run.listening ? extra.c : extra.a} />
            <Big size={36} color={run.listening ? extra.c : extra.a}>{run.listening ? 'Listening' : 'Speak'}</Big>
          </Tap>
          <View style={[row, { gap: 10 }]}>
            <Tap label={main.label} onPress={main.onPress} style={[centre, { flex: 1, height: 80, borderRadius: 24, borderWidth: 2, borderColor: extra.c }]}>
              <Big size={30} color={extra.c}>{main.label}</Big>
            </Tap>
            {run.paused && (
              <Tap label="Finish" onPress={run.finish} style={[centre, { flex: 1, height: 80, borderRadius: 24, backgroundColor: extra.b }]}>
                <Big size={30} color={extra.c}>Finish</Big>
              </Tap>
            )}
          </View>
        </>
      }
    />
  );
}
