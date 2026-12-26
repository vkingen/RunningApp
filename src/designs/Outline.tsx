import { View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { banner, Big, Icon, places, Small, smallActions, Tap, type RunView } from './kit';

const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export function Ready({ run }: RunView) {
  const { colors } = useLook();
  const size = 232;
  const r = size / 2 - 4;
  const round = 2 * Math.PI * r;
  const rows = [
    { label: 'Steps', side: run.steps.today ? `${run.steps.today} today` : 'Turn on', onPress: run.onSteps },
    { label: 'Route', side: run.route?.name ?? 'Plan one', onPress: run.onRoute },
    { label: 'Music', side: run.song?.title ?? 'Pick some', onPress: run.onMusic },
  ];
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between', paddingBottom: 6 }}>
        <Small style={{ textAlign: 'center' }}>{run.notice ?? run.headline}</Small>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={[centre, { alignSelf: 'center', width: size, height: size }]}>
          <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.line} strokeWidth={1.5} />
            {run.week.part > 0.005 && <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors.accent} strokeWidth={4} strokeLinecap="round" strokeDasharray={[round * run.week.part, round]} />}
          </Svg>
          <Big size={72} chars={4}>{run.week.km}</Big>
          <Small>of {run.week.goal} km this week</Small>
        </Tap>
        <View style={{ borderTopWidth: 1, borderColor: colors.line }}>
          {rows.map((x) => (
            <Tap key={x.label} label={x.label} onPress={x.onPress} style={{ minHeight: 60, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Small size={21}>{x.label}</Small>
              <Small color={colors.soft} lines={1} style={{ flexShrink: 1 }}>{x.side}</Small>
            </Tap>
          ))}
        </View>
        <Tap label={run.startLabel} onPress={run.start} style={[centre, { height: 112, borderRadius: 56, borderWidth: 2.5, borderColor: colors.accent }]}>
          <Big size={44} color={colors.accent}>{run.startLabel}</Big>
        </Tap>
        <View style={{ flexDirection: 'row' }}>
          {places(run).map((p) => (
            <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { flex: 1, minHeight: 48 }]}>
              <Small size={18}>{p.label}</Small>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors } = useLook();
  const top = banner(run);
  const actions = [...(run.paused ? [] : [{ label: 'Pause', icon: 'pause' as const, onPress: run.pause }]), ...smallActions(run)];
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between', paddingBottom: 6 }}>
        <Tap label={top?.big ?? 'Recording'} onPress={run.toggleMap} style={{ minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          {top?.icon && <Icon name={top.icon} size={40} color={colors.accent} thin />}
          <View style={{ flex: 1 }}>
            <Small size={top?.message ? 19 : 24} lines={2} color={top?.message ? colors.ink : colors.accent}>{top?.big ?? 'Recording'}</Small>
            {top?.small && <Small size={15} color={colors.soft} lines={1}>{top.small}</Small>}
          </View>
        </Tap>
        <View>
          <Big size={142} chars={4.1} style={{ textAlign: 'center' }}>{run.distance}</Big>
          <View style={{ height: 4, justifyContent: 'center', marginTop: 4 }}>
            <View style={{ height: 1.5, backgroundColor: colors.line }} />
            <View style={{ position: 'absolute', height: 4, borderRadius: 2, width: `${run.kmPart * 100}%`, backgroundColor: colors.accent }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View>
            <Big size={50} chars={5}>{run.time}</Big>
            <Small color={colors.soft}>Time</Small>
          </View>
          <Tap label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} style={{ alignItems: 'flex-end' }}>
            <Big size={50} chars={5}>{run.stat.value}</Big>
            <Small color={colors.soft}>{run.stat.label}</Small>
          </Tap>
        </View>
        {run.paused ? (
          <View style={{ gap: 14 }}>
            <Tap label="Resume" onPress={run.resume} style={[centre, { height: 112, borderRadius: 56, borderWidth: 2.5, borderColor: colors.accent }]}>
              <Big size={42} color={colors.accent}>Resume</Big>
            </Tap>
            <Tap label="Finish run" onPress={run.finish} style={[centre, { height: 72, borderRadius: 36, borderWidth: 1.5, borderColor: colors.ink }]}>
              <Small size={21}>Finish run</Small>
            </Tap>
          </View>
        ) : (
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { alignSelf: 'center', width: 208, height: 208, borderRadius: 104, borderWidth: 2.5, borderColor: colors.accent }]}>
            <Icon name={run.listening ? 'stop' : 'mic'} size={98} color={colors.accent} thin />
          </Tap>
        )}
        <View style={{ flexDirection: 'row' }}>
          {actions.map((a) => (
            <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, minHeight: 72, gap: 4 }]}>
              <Icon name={a.icon} size={34} color={colors.ink} thin />
              <Small size={14} lines={1}>{a.label}</Small>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}
