import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Page } from '../components/ui';
import { useLook } from '../theme';
import { banner, Big, Icon, places, Small, smallActions, Tap, type RunView } from './kit';

const box: ViewStyle = { borderRadius: 26, padding: 16, justifyContent: 'space-between', overflow: 'hidden' };

function Row({ flex, children }: { flex: number; children: ReactNode }) {
  return <View style={{ flex, flexDirection: 'row', gap: 10 }}>{children}</View>;
}

function Tile({ label, onPress, color, flex = 1, children }: { label: string; onPress?: () => void; color: string; flex?: number; children: ReactNode }) {
  const style = [box, { flex, backgroundColor: color }];
  if (!onPress) return <View accessible accessibilityLabel={label} style={style}>{children}</View>;
  return <Tap label={label} onPress={onPress} style={style}>{children}</Tap>;
}

export function Ready({ run }: RunView) {
  const { colors, extra } = useLook();
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 14, gap: 10 }}>
        <Row flex={0.8}>
          {places(run).map((p) => (
            <Tap key={p.label} label={p.label} onPress={p.onPress} style={[box, { flex: 1, backgroundColor: colors.field, justifyContent: 'center', alignItems: 'center', padding: 6 }]}>
              <Small bold size={17}>{p.label}</Small>
            </Tap>
          ))}
        </Row>
        <Row flex={2.4}>
          <Tile label={`${run.week.km} of ${run.week.goal} kilometres this week`} onPress={run.onGoals} color={extra.b} flex={1.4}>
            <Small>This week</Small>
            <Big size={56} chars={4}>{run.week.km}</Big>
            <Small>of {run.week.goal} km</Small>
          </Tile>
          <Tile label={run.steps.today ? `${run.steps.today} steps today` : 'Count my steps'} onPress={run.onSteps} color={colors.field}>
            <Small>Steps</Small>
            {run.steps.today ? <Big size={32} chars={6}>{run.steps.today}</Big> : <Small bold size={19}>Turn on</Small>}
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.line }}>
              <View style={{ height: 8, borderRadius: 4, width: `${run.steps.part * 100}%`, backgroundColor: colors.accent }} />
            </View>
          </Tile>
        </Row>
        <Row flex={2}>
          <Tile label="Plan a route" onPress={run.onRoute} color={colors.field}>
            <Small>Route</Small>
            {run.route ? <Small bold size={19} lines={2}>{run.route.name}</Small> : <Icon name="route" size={56} color={colors.ink} />}
          </Tile>
          <Tile label="Music" onPress={run.onMusic} color={colors.field}>
            <Small>Music</Small>
            {run.song ? <Small bold size={19} lines={2}>{run.song.title}</Small> : <Icon name="music" size={50} color={colors.ink} />}
          </Tile>
        </Row>
        <Row flex={3}>
          <Tile label={run.startLabel} onPress={run.start} color={extra.a}>
            <Small bold size={17}>{run.notice ?? run.headline}</Small>
            <Big size={78}>{run.startLabel}</Big>
          </Tile>
        </Row>
      </View>
    </Page>
  );
}

export function Running({ run }: RunView) {
  const { colors, extra } = useLook();
  const top = banner(run);
  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 14, gap: 10 }}>
        {top && (
          <Tap label={top.big} onPress={run.toggleMap} style={[box, { backgroundColor: extra.b, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 14, minHeight: 72 }]}>
            {top.icon && <Icon name={top.icon} size={36} color={colors.ink} />}
            <View style={{ flex: 1 }}>
              <Small bold size={top.message ? 18 : 21} lines={2}>{top.big}</Small>
              {top.small && <Small size={15} lines={1}>{top.small}</Small>}
            </View>
          </Tap>
        )}
        <Row flex={2.3}>
          <Tile label={`${run.distance} kilometres`} color={extra.c}>
            <Small color={extra.d}>km</Small>
            <Big size={118} chars={4.6} color={extra.d} style={{ marginLeft: -4 }}>{run.distance}</Big>
          </Tile>
        </Row>
        <Row flex={1.15}>
          <Tile label={`Time ${run.time}`} color={colors.field}>
            <Small size={15}>Time</Small>
            <Big size={36} chars={5}>{run.time}</Big>
          </Tile>
          <Tile label={`${run.stat.label} ${run.stat.value}. Tap for another number`} onPress={run.nextStat} color={colors.field}>
            <Small size={15}>{run.stat.label}</Small>
            <Big size={36} chars={5}>{run.stat.value}</Big>
          </Tile>
        </Row>
        <Row flex={3.4}>
          {run.paused ? (
            <View style={{ flex: 1, gap: 10 }}>
              <Tile label="Resume" onPress={run.resume} color={extra.a} flex={2}>
                <Small bold size={17}>Paused</Small>
                <Big size={60}>Resume</Big>
              </Tile>
              <Tile label="Finish run" onPress={run.finish} color={extra.b}>
                <Big size={30}>Finish run</Big>
              </Tile>
            </View>
          ) : (
            <>
              <Tile label={run.listening ? 'Stop listening' : 'Speak'} onPress={run.speak} color={extra.a} flex={2}>
                <Small bold size={17}>Voice</Small>
                <View style={{ alignItems: 'center' }}>
                  <Icon name={run.listening ? 'stop' : 'mic'} size={104} color={colors.ink} />
                </View>
                <Big size={30} chars={9}>{run.listening ? 'Listening' : 'Speak'}</Big>
              </Tile>
              <View style={{ flex: 1, gap: 10 }}>
                {smallActions(run).map((a) => (
                  <Tile key={a.label} label={a.label} onPress={a.onPress} color={colors.field}>
                    <Small size={15} lines={1}>{a.label}</Small>
                    <Icon name={a.icon} size={30} color={colors.ink} />
                  </Tile>
                ))}
              </View>
            </>
          )}
        </Row>
        {!run.paused && (
          <Row flex={0.9}>
            <Tap label="Pause" onPress={run.pause} style={[box, { flex: 1, backgroundColor: extra.c, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
              <Icon name="pause" size={28} color={extra.d} />
              <Small bold size={22} color={extra.d}>Pause</Small>
            </Tap>
          </Row>
        )}
      </View>
    </Page>
  );
}
