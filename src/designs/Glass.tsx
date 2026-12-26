import { View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { banner, Big, Icon, places, Small, smallActions, Tap, type RunView } from './kit';
import { panel } from './surfaces';

const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 };
const centre: ViewStyle = { alignItems: 'center', justifyContent: 'center' };

export function Ready({ run }: RunView) {
  const look = useLook();
  const { colors } = look;
  const rows = [
    { icon: 'steps' as const, big: run.steps.today ? `${run.steps.today} steps` : 'Count my steps', small: run.steps.today ? 'today' : 'all day, also without a run', onPress: run.onSteps },
    { icon: 'route' as const, big: run.route?.name ?? 'Plan a route', small: run.route?.km ?? 'a loop, a place or a drawing', onPress: run.onRoute },
    { icon: 'music' as const, big: run.song?.title ?? 'Music', small: run.song?.artist ?? 'songs, folders and playlists', onPress: run.onMusic },
  ];
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'space-between', paddingBottom: 8 }}>
        <View style={row}>
          {places(run).map((p) => (
            <Tap key={p.label} label={p.label} onPress={p.onPress} style={[centre, { minHeight: 48, flex: 1 }]}>
              <Small bold size={17}>{p.label}</Small>
            </Tap>
          ))}
        </View>
        <Tap label={`${run.week.km} of ${run.week.goal} kilometres this week. Opens goals`} onPress={run.onGoals} style={{ alignItems: 'center' }}>
          <Small>This week</Small>
          <Big size={104} chars={4}>{run.week.km}</Big>
          <Small>of {run.week.goal} km</Small>
        </Tap>
        <View style={{ gap: 10 }}>
          {rows.map((r) => (
            <Tap key={r.icon} label={r.big} onPress={r.onPress} style={[panel(look), row]}>
              <View style={{ flex: 1 }}>
                <Small bold size={19} lines={1}>{r.big}</Small>
                <Small size={15} color={colors.soft} lines={1}>{r.small}</Small>
              </View>
              <Icon name={r.icon} size={30} color={colors.ink} />
            </Tap>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <Small style={{ textAlign: 'center' }}>{run.notice ?? run.headline}</Small>
          <Tap label={run.startLabel} onPress={run.start} style={[centre, { height: 116, borderRadius: 58, backgroundColor: colors.accent }]}>
            <Big size={44} color={colors.onAccent}>{run.startLabel}</Big>
          </Tap>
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
      <View style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'space-between', paddingBottom: 8 }}>
        <Tap label={top?.big ?? 'Recording'} onPress={run.toggleMap} style={[panel(look), row, { minHeight: 68 }]}>
          <View style={{ flex: 1 }}>
            <Small bold size={top?.message ? 18 : 22} lines={2}>{top?.big ?? 'Recording'}</Small>
            {top?.small && <Small size={15} color={colors.soft} lines={1}>{top.small}</Small>}
          </View>
          {top?.icon && <Icon name={top.icon} size={36} color={colors.ink} />}
        </Tap>
        <View style={{ alignItems: 'center' }}>
          <Big size={138} chars={4}>{run.distance}</Big>
        </View>
        <View style={[panel(look), { flexDirection: 'row' }]}>
          <View style={{ flex: 1 }}>
            <Small color={colors.soft}>Time</Small>
            <Big size={38} chars={6}>{run.time}</Big>
          </View>
          <Tap label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} style={{ flex: 1, alignItems: 'flex-end' }}>
            <Small color={colors.soft}>{run.stat.label}</Small>
            <Big size={38} chars={6}>{run.stat.value}</Big>
          </Tap>
        </View>
        {run.paused ? (
          <View style={{ gap: 12 }}>
            <Tap label="Resume" onPress={run.resume} style={[centre, { height: 116, borderRadius: 58, backgroundColor: colors.accent }]}>
              <Big size={42} color={colors.onAccent}>Resume</Big>
            </Tap>
            <Tap label="Finish run" onPress={run.finish} style={[panel(look), centre, { height: 72, borderRadius: 36 }]}>
              <Small bold size={21}>Finish run</Small>
            </Tap>
          </View>
        ) : (
          <Tap label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} style={[centre, { alignSelf: 'center', width: 204, height: 204, borderRadius: 102, backgroundColor: colors.accent }]}>
            <Icon name={run.listening ? 'stop' : 'mic'} size={92} color={colors.onAccent} />
          </Tap>
        )}
        <View style={[panel(look), row, { height: 76, borderRadius: 38, paddingVertical: 0, paddingHorizontal: 12 }]}>
          {[...(run.paused ? [] : [{ label: 'Pause', icon: 'pause' as const, onPress: run.pause }]), ...smallActions(run)].map((a) => (
            <Tap key={a.label} label={a.label} onPress={a.onPress} style={[centre, { flex: 1, height: 72 }]}>
              <Icon name={a.icon} size={28} color={colors.ink} />
              <Small size={13} lines={1}>{a.label}</Small>
            </Tap>
          ))}
        </View>
      </View>
    </Page>
  );
}
