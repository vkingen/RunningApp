import { View } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { banner, Big, places, Small, smallActions, Tap, type RunView } from './kit';

/** One word on its own line that is also a button. */
export function Word({ children, onPress, size = 46, red = false }: { children: string; onPress: () => void; size?: number; red?: boolean }) {
  const { colors } = useLook();
  return (
    <Tap label={children} onPress={onPress} style={{ minHeight: 50, justifyContent: 'center' }}>
      <Big size={size} color={red ? colors.accent : colors.ink} chars={size > 60 ? 6 : 13}>{children}</Big>
    </Tap>
  );
}

export function Ready({ run }: RunView) {
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Small size={19}>{run.week.km} of {run.week.goal} km this week.</Small>
          <Small size={19}>{run.notice ?? run.headline}.</Small>
        </View>
        <View>
          {places(run).slice().reverse().map((p) => (
            <Word key={p.label} onPress={p.onPress}>{p.label}</Word>
          ))}
          <Word onPress={run.onSteps}>{run.steps.today ? `${run.steps.today} steps` : 'Steps'}</Word>
          <Word onPress={run.onMusic}>Music</Word>
          <Word onPress={run.onRoute}>{run.route?.name ?? 'Route'}</Word>
          <View style={{ height: 18 }} />
          <Word onPress={run.start} size={112} red>{run.startLabel}</Word>
        </View>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors } = useLook();
  const top = banner(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'space-between' }}>
        <Tap label={top?.big ?? 'Recording'} onPress={run.toggleMap} style={{ minHeight: 84 }}>
          <Small bold size={top?.message ? 22 : 29} lines={3} style={{ letterSpacing: -0.6 }}>{top?.big ?? ''}</Small>
          {top?.small && <Small size={17}>{top.small}</Small>}
        </Tap>
        <View>
          <Big size={152} chars={4} style={{ marginLeft: -8 }}>{run.distance}</Big>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <Big size={46} chars={6}>{run.time}</Big>
              <Small color={colors.soft}>Time</Small>
            </View>
            <Tap label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} style={{ alignItems: 'flex-end' }}>
              <Big size={46} chars={6}>{run.stat.value}</Big>
              <Small color={colors.soft}>{run.stat.label}</Small>
            </Tap>
          </View>
        </View>
        <View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 26 }}>
            {!run.paused && <Word onPress={run.pause} size={40}>Pause</Word>}
            {run.paused && <Word onPress={run.finish} size={40}>Finish run</Word>}
            {smallActions(run).map((a) => (
              <Word key={a.label} onPress={a.onPress} size={40}>{a.label}</Word>
            ))}
          </View>
          <View style={{ height: 14 }} />
          {run.paused ? (
            <Word onPress={run.resume} size={70} red>Resume</Word>
          ) : (
            <Word onPress={run.speak} size={92} red>{run.listening ? 'Listening' : 'Speak'}</Word>
          )}
        </View>
      </View>
    </Page>
  );
}
