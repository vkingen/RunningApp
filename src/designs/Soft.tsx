import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { banner, Big, Icon, places, Small, smallActions, Tap, type RunView } from './kit';
import { pressedIn, raised } from './surfaces';

const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

function Ring({ size, part, children }: { size: number; part: number; children: ReactNode }) {
  const look = useLook();
  const r = size / 2 - 14;
  const round = 2 * Math.PI * r;
  return (
    <View style={[pressedIn(look), centre, { width: size, height: size, borderRadius: size / 2 }]}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {part > 0.005 && (
          <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={look.colors.accent} strokeWidth={12} strokeLinecap="round" strokeDasharray={[round * part, round]} />
        )}
      </Svg>
      {children}
    </View>
  );
}

function Key({ label, icon, onPress }: { label: string; icon?: Parameters<typeof Icon>[0]['name']; onPress: () => void }) {
  const look = useLook();
  return (
    <Tap label={label} onPress={onPress} style={[raised(look), centre, { flex: 1, minHeight: 76, borderRadius: 30, gap: 4, paddingHorizontal: 2 }]}>
      {icon && <Icon name={icon} size={26} color={look.colors.ink} />}
      <Small size={14} lines={1}>{label}</Small>
    </Tap>
  );
}

export function Ready({ run }: RunView) {
  const look = useLook();
  const { colors } = look;
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between', paddingBottom: 14 }}>
        <Small bold size={21} style={{ textAlign: 'center' }}>{run.notice ?? run.headline}</Small>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ alignSelf: 'center' }}>
          <Ring size={212} part={run.week.part}>
            <Big size={64} chars={4}>{run.week.km}</Big>
            <Small>of {run.week.goal} km this week</Small>
          </Ring>
        </Tap>
        <Tap
          label={run.steps.today ? `${run.steps.today} steps today` : 'Count my steps'}
          onPress={run.onSteps}
          style={[pressedIn(look), { borderRadius: 26, minHeight: 52, justifyContent: 'center', overflow: 'hidden' }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <Icon name="steps" size={22} color={colors.accent} />
            <Small bold size={18}>{run.steps.today ? `${run.steps.today} steps today` : 'Count my steps'}</Small>
          </View>
        </Tap>
        <View style={{ flexDirection: 'row', gap: 18 }}>
          <Key label={run.route?.name ?? 'Route'} icon="route" onPress={run.onRoute} />
          <Key label="Music" icon="music" onPress={run.onMusic} />
        </View>
        <Tap label={run.startLabel} onPress={run.start} style={[raised(look), centre, { height: 128, borderRadius: 50 }]}>
          <Big size={52} color={colors.accent}>{run.startLabel}</Big>
        </Tap>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {places(run).map((p) => (
            <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { flex: 1, minHeight: 48 }]}>
              <Small bold size={17}>{p.label}</Small>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const look = useLook();
  const { colors } = look;
  const top = banner(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between', paddingBottom: 14 }}>
        <Tap label={top?.big ?? 'Recording'} onPress={run.toggleMap} style={[pressedIn(look), { borderRadius: 32, minHeight: 68, paddingHorizontal: 22, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }]}>
          {top?.icon && <Icon name={top.icon} size={34} color={colors.accent} />}
          <View style={{ flexShrink: 1 }}>
            <Small bold size={top?.message ? 18 : 21} lines={2}>{top?.big ?? 'Recording'}</Small>
            {top?.small && <Small size={15} color={colors.soft} lines={1}>{top.small}</Small>}
          </View>
        </Tap>
        <View style={{ alignItems: 'center' }}>
          <Big size={122} chars={4}>{run.distance}</Big>
          <Small color={colors.soft} style={{ marginTop: -8 }}>km</Small>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Big size={40} chars={6}>{run.time}</Big>
            <Small color={colors.soft}>Time</Small>
          </View>
          <Tap label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} style={{ flex: 1, alignItems: 'center' }}>
            <Big size={40} chars={6}>{run.stat.value}</Big>
            <Small color={colors.soft}>{run.stat.label}</Small>
          </Tap>
        </View>
        {run.paused ? (
          <View style={{ gap: 18 }}>
            <Tap label="Resume" onPress={run.resume} style={[raised(look), centre, { height: 112, borderRadius: 46 }]}>
              <Big size={44} color={colors.accent}>Resume</Big>
            </Tap>
            <Tap label="Finish run" onPress={run.finish} style={[raised(look), centre, { height: 72, borderRadius: 34 }]}>
              <Small bold size={22}>Finish run</Small>
            </Tap>
          </View>
        ) : (
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[raised(look), centre, { alignSelf: 'center', width: 192, height: 192, borderRadius: 96 }]}>
            <View style={[pressedIn(look), centre, { width: 148, height: 148, borderRadius: 74 }]}>
              <Icon name={run.listening ? 'stop' : 'mic'} size={78} color={colors.accent} />
            </View>
          </Tap>
        )}
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {!run.paused && <Key label="Pause" icon="pause" onPress={run.pause} />}
          {smallActions(run).map((a) => (
            <Key key={a.label} {...a} />
          ))}
        </View>
      </View>
    </Page>
  );
}
