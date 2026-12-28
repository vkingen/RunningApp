import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { LiveLine, Ring } from './drawings';
import { Banner, Big, choices, Icon, mainAction, places, Small, smallActions, Tap, type IconName, type RunView } from './kit';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const start = mainAction(run);
  const [route, ...rest] = choices(run);
  const [runs, , notes, settings] = places(run);
  const left = Math.max(0, run.week.goal - Number(run.week.km));
  const facts = [
    { value: run.steps.today ?? '–', label: 'Steps', onPress: run.onSteps },
    { value: run.week.km, label: 'km this week', onPress: run.onGoals },
    { value: left.toFixed(1), label: 'km to go', onPress: run.onGoals },
  ];
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20, gap: 18 }}>
        <View style={[row, { justifyContent: 'space-between' }]}>
          <View>
            <Big size={32}>Today</Big>
            <Small color={colors.soft}>{run.notice ?? run.headline}</Small>
          </View>
          <View style={[row, { gap: 10 }]}>
            {[notes, settings].map((p) => (
              <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { width: 52, height: 52, borderRadius: 26, backgroundColor: extra.a }]}>
                <Icon name={p.icon} size={24} color={colors.ink} />
              </Tap>
            ))}
          </View>
        </View>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={[row, { gap: 16 }]}>
          <Ring size={76} part={run.week.part} thick={9} track={extra.b}>
            <Small size={16} color={colors.soft}>{`${Math.round(run.week.part * 100)}%`}</Small>
          </Ring>
          <View style={{ flex: 1 }}>
            <Big size={28}>{`${run.week.km} km`}</Big>
            <Small color={colors.soft}>{`Goal ${run.week.goal} km a week`}</Small>
          </View>
        </Tap>
        <View style={row}>
          {facts.map((f) => (
            <Tap key={f.label} label={`${f.label}: ${f.value}`} onPress={f.onPress} style={{ flex: 1, alignItems: 'center' }}>
              <Big size={22} chars={7}>{f.value}</Big>
              <Small size={15} color={colors.soft}>{f.label}</Small>
            </Tap>
          ))}
        </View>
        <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, minHeight: 200, backgroundColor: extra.a, borderRadius: 24, overflow: 'hidden' }}>
          <View style={StyleSheet.absoluteFill}>{size.w > 0 && <LiveLine path={[]} plan={run.plan?.line} width={size.w} height={size.h} />}</View>
          <Tap label={`Route: ${route.side}`} onPress={route.onPress} style={{ padding: 20, flex: 1 }}>
            <Big size={30} chars={17}>{run.route?.name ?? 'Free run'}</Big>
            <Small color={colors.soft}>{run.route ? run.route.km : 'Tap to plan a route'}</Small>
          </Tap>
          <Tap label={start.label} onPress={start.onPress} style={[centre, { position: 'absolute', right: 0, bottom: 0, width: '62%', height: 92, backgroundColor: colors.accent, borderTopLeftRadius: 24 }]}>
            <Big size={32} color={colors.onAccent}>{start.label}</Big>
          </Tap>
        </View>
        <View style={[row, { gap: 12 }]}>
          {[rest[0], { ...runs, side: 'See them all' }, { ...rest[1], label: 'Goals', side: `${run.week.goal} km`, icon: 'goals' as IconName, onPress: run.onGoals }].map((c) => (
            <Tap key={c.label} label={`${c.label}: ${c.side}`} onPress={c.onPress} style={{ flex: 1, height: 112, borderRadius: 20, backgroundColor: extra.a, padding: 14, justifyContent: 'space-between' }}>
              <Icon name={c.icon} size={24} color={colors.accent} />
              <View>
                <Small bold size={17}>{c.label}</Small>
                <Small size={13} color={colors.soft} lines={1}>{c.side}</Small>
              </View>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const main = mainAction(run);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const facts: { icon: IconName; value: string; label: string }[] = [
    { icon: 'clock', value: run.time, label: 'Time' },
    { icon: 'pace', value: run.stats[0].value, label: 'Pace' },
    { icon: 'pace', value: run.stats[1].value, label: 'Average' },
    run.stats[2] ? { icon: 'steps', value: run.stats[2].value, label: 'Steps /min' } : { icon: 'steps', value: run.steps.today ?? '–', label: 'Steps today' },
  ];
  return (
    <Page>
      <Tap label={run.song ? `Playing ${run.song.title}. Opens music` : 'Pick music'} onPress={run.onMusic} style={[row, { justifyContent: 'center', gap: 8, minHeight: 40, paddingHorizontal: 30 }]}>
        <Icon name="music" size={18} color={colors.soft} />
        <Small color={colors.soft} lines={1}>{run.song ? [run.song.title, run.song.artist].filter(Boolean).join(', ') : 'No music'}</Small>
      </Tap>
      <View onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1 }}>
        <Tap label="Show the map" onPress={run.toggleMap} style={StyleSheet.absoluteFill}>
          {size.w > 0 && <LiveLine path={run.tracker?.path ?? []} plan={run.plan?.line} width={size.w} height={size.h} />}
        </Tap>
        <Banner run={run} color={colors.ink} style={{ marginHorizontal: 16, padding: 14, borderRadius: 18, backgroundColor: extra.b }} />
      </View>
      <View style={[row, { flexWrap: 'wrap', paddingHorizontal: 24, rowGap: 18, paddingTop: 16 }]}>
        {facts.map((f) => (
          <View key={f.label} accessible style={[row, { width: '50%', gap: 12 }]}>
            <Icon name={f.icon} size={26} color={colors.accent} />
            <View>
              <Big size={28} chars={7}>{f.value}</Big>
              <Small size={15} color={colors.soft}>{f.label}</Small>
            </View>
          </View>
        ))}
      </View>
      <View style={[row, { paddingHorizontal: 16, paddingTop: 18, gap: 10 }]}>
        {smallActions(run).map((a) => (
          <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, height: 60, borderRadius: 18, backgroundColor: extra.a }]}>
            <Icon name={a.icon} size={24} color={colors.ink} />
            <Small size={13} color={colors.soft}>{a.label}</Small>
          </Tap>
        ))}
        {run.paused && (
          <Tap label="Finish" onPress={run.finish} style={[centre, { flex: 1.6, height: 60, borderRadius: 18, borderWidth: 2, borderColor: colors.accent }]}>
            <Small bold size={19} color={colors.accent}>Finish</Small>
          </Tap>
        )}
      </View>
      <View style={[row, { marginTop: 18, paddingLeft: 20, height: 116 }]}>
        <View style={{ flex: 1 }}>
          <Big size={60} chars={4}>{run.distance}</Big>
          <Small color={colors.soft}>Kilometres</Small>
        </View>
        <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { width: 78, height: 116, backgroundColor: run.listening ? colors.ink : extra.b, borderTopLeftRadius: 26, borderBottomLeftRadius: 26 }]}>
          <Icon name="mic" size={36} color={run.listening ? colors.onAccent : colors.ink} />
        </Tap>
        <Tap label={main.label} onPress={main.onPress} style={[centre, { width: 96, height: 116, backgroundColor: colors.accent }]}>
          <Icon name={main.icon} size={42} color={colors.onAccent} />
        </Tap>
      </View>
    </Page>
  );
}
