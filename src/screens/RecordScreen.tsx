import { Pressable, Text, View } from 'react-native';
import { MusicBar } from '../components/MusicControls';
import { RouteMap } from '../components/RouteMap';
import { Dial } from '../components/TrackOval';
import { Button, Page, Stat } from '../components/ui';
import { designs } from '../designs';
import { RunMap } from '../designs/RunMap';
import { themed, useLook } from '../theme';
import { useRun, type Run, type RunLinks } from '../useRun';

/** The screen before and during a run, drawn by the look you chose in Settings. */
export function RecordScreen(links: RunLinks) {
  const run = useRun(links);
  const { design } = useLook();
  if (design === 'classic') return <Classic run={run} />;
  if (!run.idle && run.showMap) return <RunMap run={run} />;
  const { Ready, Running } = designs[design];
  return run.idle ? <Ready run={run} /> : <Running run={run} />;
}

function Classic({ run }: { run: Run }) {
  const styles = useStyles();
  const { colors } = useLook();
  const { idle, paused, allowed, gps, headline, plan, direction, showMap, recorder, tracker, notice, spoken, song, stats } = run;
  // Paused swaps the colours, so one glance tells you the clock has stopped.
  const fg = paused ? colors.onAccent : colors.ink;
  const strong = paused ? colors.onAccent : colors.accent;
  const onStrong = paused ? colors.accent : colors.onAccent;

  return (
    <Page background={paused ? colors.accent : colors.bg}>
      {idle && (
        <Pressable accessibilityRole="button" onPress={run.onSteps} hitSlop={8} style={styles.steps}>
          <Text style={[styles.small, { color: colors.soft }]}>
            {run.steps.today === null ? 'Count my steps' : `${run.steps.today} steps today`}
          </Text>
        </Pressable>
      )}
      <View style={styles.top}>
        <Text accessibilityLiveRegion="polite" style={[styles.status, { color: fg }]}>
          {headline}
        </Text>
      </View>

      {direction && (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Shows the map"
          onPress={run.toggleMap}
          style={[styles.direction, { borderColor: fg }]}
        >
          <Text accessibilityLiveRegion="polite" numberOfLines={2} style={[styles.directionBig, { color: fg }]}>
            {direction.big}
          </Text>
          <Text style={[styles.small, { color: fg }]}>{direction.small}</Text>
        </Pressable>
      )}

      {!idle && showMap ? (
        <View style={styles.mapPage}>
          <View style={styles.row}>
            <Stat value={run.distance} label="km" color={fg} size={40} />
            <Stat value={run.time} label="Time" color={fg} size={40} />
            <Stat value={stats[0].value} label="Pace /km" color={fg} size={40} />
          </View>
          <RouteMap path={tracker?.path ?? []} follow={recorder.lastPoint} plan={plan?.line} />
        </View>
      ) : (
        <View style={styles.middle}>
          <Dial progress={run.kmPart} line={fg} highlight={strong}>
            <Text style={[styles.distance, { color: fg }]}>{run.distance}</Text>
            <Text style={[styles.unit, { color: fg }]}>km</Text>
          </Dial>

          {idle ? (
            <Text style={[styles.hint, { color: fg }]}>
              {!allowed
                ? 'Open Phone setup to allow precise location.'
                : gps === 'GPS ready'
                  ? 'You can lock the screen during your run.'
                  : 'Wait for “GPS ready” before you start. The first kilometre will be more accurate.'}
            </Text>
          ) : (
            <View style={{ gap: direction ? 14 : 28 }}>
              <View style={styles.row}>
                <Stat value={run.time} label="Time" color={fg} size={direction ? 60 : 84} />
              </View>
              <View style={styles.row}>
                {stats.map((s) => (
                  <Stat key={s.label} value={s.value} label={s.label} color={fg} />
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {notice && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      )}

      {spoken && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {spoken}
        </Text>
      )}

      <View style={styles.actions}>
        <MusicBar color={fg} onOpen={run.onMusic} />
        {!idle && (
          <View style={styles.links}>
            <Button kind="text" label={showMap ? 'Show numbers' : 'Show map'} color={fg} onPress={run.toggleMap} />
            {!song && <Button kind="text" label="Music" color={fg} onPress={run.onMusic} />}
            <Button kind="text" label={run.listening ? 'Stop' : 'Voice'} color={fg} onPress={run.speak} />
          </View>
        )}
        {!idle && showMap && !plan && (tracker?.distanceM ?? 0) > 200 && (
          <Button kind="text" label={run.finding ? 'Finding the way…' : 'Guide me back to the start'} color={fg} onPress={run.wayBack} />
        )}
        {!idle && showMap && plan && <Button kind="text" label="Stop directions" color={fg} onPress={run.stopDirections} />}
        {!idle && showMap && run.stopped && <Button kind="text" label="Resume directions" color={fg} onPress={run.resumeDirections} />}
        {idle && (
          <>
            {plan ? (
              <View style={styles.route}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.routeName}>{run.route!.name}</Text>
                  <Text style={[styles.small, { color: colors.soft }]}>{run.route!.km}{plan.turns.length ? ', with directions' : ''}</Text>
                </View>
                <Button kind="text" label="Remove" onPress={run.clearRoute} />
              </View>
            ) : (
              <Button kind="outline" label="Plan a route" onPress={run.onRoute} />
            )}
            <Button
              big
              label={allowed ? 'Start run' : 'Phone setup'}
              color={strong}
              textColor={onStrong}
              onPress={run.start}
            />
            <View style={styles.links}>
              <Button kind="text" label="Runs" color={fg} onPress={run.onRuns} />
              <Button kind="text" label="Goals" color={fg} onPress={run.onGoals} />
              <Button kind="text" label="Music" color={fg} onPress={run.onMusic} />
              <Button kind="text" label="Notes" color={fg} onPress={run.onNotes} />
              <Button kind="text" label="Settings" color={fg} onPress={run.onSettings} />
            </View>
          </>
        )}
        {!idle && !paused && (
          <Button big label="Pause" color={strong} textColor={onStrong} onPress={run.pause} />
        )}
        {paused && (
          <>
            <Button big label="Resume" color={strong} textColor={onStrong} onPress={run.resume} />
            <Button
              kind="outline"
              color={strong}
              label="Finish run"
              onPress={run.finish}
            />
          </>
        )}
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  top: { minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: fonts.textBold, fontSize: 18 },
  middle: { flex: 1, justifyContent: 'center', gap: 32, paddingHorizontal: 16 },
  mapPage: { flex: 1, gap: 12, paddingTop: 8 },
  distance: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 104 * fonts.scale, lineHeight: 104 },
  unit: { fontFamily: fonts.text, fontSize: 18, marginTop: -6 },
  row: { flexDirection: 'row' },
  hint: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, textAlign: 'center', maxWidth: 320, alignSelf: 'center' },
  notice: {
    fontFamily: fonts.text,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    backgroundColor: colors.field,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  actions: { paddingHorizontal: 20, gap: 12 },
  small: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22 },
  steps: { alignItems: 'center', minHeight: 32, justifyContent: 'center' },
  direction: { marginHorizontal: 20, marginTop: 8, borderTopWidth: 1.5, borderBottomWidth: 1.5, paddingVertical: 10 },
  directionBig: { fontFamily: fonts.textBold, fontSize: 22, lineHeight: 28 },
  route: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.field, borderRadius: 12, paddingLeft: 16, minHeight: 60 },
  routeName: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
}));
