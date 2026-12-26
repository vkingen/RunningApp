import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLook } from '../theme';
import { banner, Big, Icon, places, Small, smallActions, Tap, type RunView } from './kit';

const inside: ViewStyle = { paddingHorizontal: 24, justifyContent: 'center' };
const side: ViewStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 };

/** Part of the screen from edge to edge. */
function Band({ flex, color, label, onPress, style, children }: { flex: number; color: string; label?: string; onPress?: () => void; style?: ViewStyle; children: ReactNode }) {
  const look = [inside, { flex, backgroundColor: color }, style];
  return onPress ? <Tap label={label!} onPress={onPress} style={look}>{children}</Tap> : <View style={look}>{children}</View>;
}

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Band flex={2.3} color={colors.accent} label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ paddingTop: insets.top + 8 }}>
        <Small size={18} color={extra.b}>This week</Small>
        <Big size={88} chars={5} color={extra.b}>{run.week.km}</Big>
        <Small size={18} color={extra.b}>of {run.week.goal} km</Small>
      </Band>
      <Band flex={1} color={extra.c} label="Steps" onPress={run.onSteps} style={side}>
        <Big size={29}>Steps</Big>
        <Small size={18}>{run.steps.today ? `${run.steps.today} today` : 'Turn on'}</Small>
      </Band>
      <Band flex={1} color={extra.b} label="Route" onPress={run.onRoute} style={side}>
        <Big size={29}>Route</Big>
        <Small size={18} lines={1} style={{ flexShrink: 1 }}>{run.route?.name ?? 'Plan one'}</Small>
      </Band>
      <Band flex={1} color={colors.bg} label="Music" onPress={run.onMusic} style={side}>
        <Big size={29}>Music</Big>
        <Small size={18} lines={1} style={{ flexShrink: 1 }}>{run.song?.title ?? 'Pick some'}</Small>
      </Band>
      <Band flex={3} color={extra.a} label={run.startLabel} onPress={run.start}>
        <Small size={18}>{run.notice ?? run.headline}</Small>
        <Big size={96}>{run.startLabel}</Big>
      </Band>
      <View style={{ flexDirection: 'row', backgroundColor: colors.accent, paddingBottom: insets.bottom }}>
        {places(run).map((p) => (
          <Tap key={p.label} label={p.label} onPress={p.onPress} style={{ flex: 1, height: 62, alignItems: 'center', justifyContent: 'center' }}>
            <Small bold size={17} color={extra.b}>{p.label}</Small>
          </Tap>
        ))}
      </View>
    </View>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const insets = useSafeAreaInsets();
  const top = banner(run);
  const actions = [...(run.paused ? [] : [{ label: 'Pause', icon: 'pause' as const, onPress: run.pause }]), ...smallActions(run)];
  const shades = [colors.accent, colors.bg, extra.b, extra.c];
  return (
    <View style={{ flex: 1 }}>
      <Band flex={1.25} color={colors.bg} label={top?.big ?? 'Recording'} onPress={run.toggleMap} style={{ ...side, paddingTop: insets.top + 6, minHeight: 100 }}>
        <View style={{ flex: 1 }}>
          <Small bold size={top?.message ? 19 : 24} lines={2}>{top?.big ?? 'Recording'}</Small>
          {top?.small && <Small lines={1}>{top.small}</Small>}
        </View>
        {top?.icon && <Icon name={top.icon} size={42} color={colors.ink} />}
      </Band>
      <Band flex={1.9} color={colors.accent}>
        <Big size={132} chars={4.4} color={extra.b} style={{ marginLeft: -5 }}>{run.distance}</Big>
      </Band>
      <View style={{ flex: 1.15, flexDirection: 'row' }}>
        <Band flex={1} color={extra.b} style={{ alignItems: 'center', paddingHorizontal: 8 }}>
          <Big size={42} chars={5}>{run.time}</Big>
          <Small size={15}>Time</Small>
        </Band>
        <Band flex={1} color={extra.c} label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} style={{ alignItems: 'center', paddingHorizontal: 8 }}>
          <Big size={42} chars={5}>{run.stat.value}</Big>
          <Small size={15}>{run.stat.label}</Small>
        </Band>
      </View>
      {run.paused ? (
        <>
          <Band flex={2} color={extra.a} label="Resume" onPress={run.resume}>
            <Big size={68}>Resume</Big>
          </Band>
          <Band flex={1} color={extra.d} label="Finish run" onPress={run.finish}>
            <Big size={32}>Finish run</Big>
          </Band>
        </>
      ) : (
        <Band flex={2.9} color={extra.a} label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={side}>
          <Big size={52} chars={7}>{run.listening ? 'Listening' : 'Speak'}</Big>
          <Icon name={run.listening ? 'stop' : 'mic'} size={104} color={colors.ink} />
        </Band>
      )}
      <View style={{ flex: 1.35, flexDirection: 'row' }}>
        {actions.map((a, i) => (
          <Band key={a.label} flex={1} color={shades[i]} label={a.label} onPress={a.onPress} style={{ alignItems: 'center', paddingHorizontal: 4, gap: 4, paddingBottom: insets.bottom }}>
            <Icon name={a.icon} size={36} color={i ? colors.ink : extra.b} />
            <Small size={14} lines={1} color={i ? colors.ink : extra.b}>{a.label}</Small>
          </Band>
        ))}
      </View>
    </View>
  );
}
