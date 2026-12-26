import { Location, LocationAccuracy } from '../platform/location';
import { useEffect, useState } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import { MusicBar } from '../components/MusicControls';
import { RouteMap } from '../components/RouteMap';
import { Dial } from '../components/TrackOval';
import { Button, Page, Stat } from '../components/ui';
import { config } from '../config';
import { averageSpeed, formatDistance, formatDuration, formatPace } from '../lib/format';
import { kilometres, metres } from '../lib/navigator';
import { dayOf, formatSteps } from '../lib/steps';
import { listen, useListening } from '../listening';
import { setTalking, useMusic } from '../music';
import { clearRoute, goBackTo, useNavigation } from '../navigation';
import { refreshSteps, useSteps } from '../steps';
import {
  cadence,
  finishRun,
  getRecorder,
  pauseRun,
  resumeRun,
  startGps,
  startRun,
  stopGps,
  useRecorder,
  type RecorderState,
} from '../recorder';
import { themed, useLook } from '../theme';

type Props = {
  onRuns: () => void;
  onProgress: () => void;
  onMusic: () => void;
  onRoute: () => void;
  onSteps: () => void;
  onSettings: () => void;
  onSetup: () => void;
  onFinished: (runId: number) => void;
};

function gpsStatus({ lastPoint, lastPointAt }: RecorderState, now: number) {
  if (!lastPoint || now - lastPointAt > 10_000) return 'Looking for GPS…';
  const acc = lastPoint.acc ?? 999;
  if (acc <= config.goodAccuracyM) return 'GPS ready';
  return acc <= config.maxAccuracyM ? 'GPS is weak' : 'GPS is too weak to measure';
}

export function RecordScreen({ onRuns, onProgress, onMusic, onRoute, onSteps, onSettings, onSetup, onFinished }: Props) {
  const styles = useStyles();
  const { colors } = useLook();
  const recorder = useRecorder();
  const { status, tracker, notice } = recorder;
  const music = useMusic();
  const { plan, guidance, searching } = useNavigation();
  const voice = useListening();
  const steps = useSteps();
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [allowed, setAllowed] = useState(true);
  const [showMap, setShowMap] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  // Find satellites before the run starts, and look again after a visit to the phone's settings.
  useEffect(() => {
    const check = async () => {
      const p = await Location.getForegroundPermissions();
      const ok = p.granted && p.accuracy === LocationAccuracy.FULL;
      setAllowed(ok);
      if (ok) startGps();
    };
    check();
    refreshSteps();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [status]);

  // Leaving this screen without a run going: turn GPS off to save battery.
  useEffect(
    () => () => {
      if (getRecorder().status === 'idle') stopGps();
    },
    [],
  );

  const paused = status === 'paused';
  const idle = status === 'idle';
  // Paused swaps the colours, so one glance tells you the clock has stopped.
  const fg = paused ? colors.onAccent : colors.ink;
  const strong = paused ? colors.onAccent : colors.accent;
  const onStrong = paused ? colors.accent : colors.onAccent;
  const time = tracker?.movingMs(now) ?? 0;
  const distance = tracker?.distanceM ?? 0;
  const gps = gpsStatus(recorder, now);
  const autoPaused = status === 'recording' && !!tracker?.isAutoPaused(now);
  const headline = !allowed
    ? 'Location is off for this app'
    : paused
      ? 'Paused'
      : idle || gps !== 'GPS ready'
        ? gps
        : autoPaused
          ? 'Paused while you stand still'
          : 'Recording';
  const pace = paused || autoPaused ? '–:––' : formatPace(tracker?.currentSpeed(now) ?? null);

  const perMinute = paused ? null : cadence(now);
  const stepsToday = steps.status === 'on' ? (steps.days.get(dayOf(now)) ?? 0) : null;

  const spokenText =
    voice.status !== 'idle'
      ? voice.heard || 'Listening… say “next song” or “how far”'
      : voice.reply && now - voice.repliedAt < 6000
        ? voice.reply
        : problem;

  const wayBack = async () => {
    const start = tracker?.path[0];
    if (!start || !recorder.lastPoint || finding) return;
    setFinding(true);
    setProblem(null);
    try {
      await goBackTo(recorder.lastPoint, start);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setFinding(false);
    }
  };

  const direction =
    !plan || !guidance || idle
      ? null
      : searching
        ? { big: 'Finding a new way…', small: 'Keep going, or turn back to the line on the map' }
        : guidance.state === 'toStart'
          ? { big: 'Go to the start of the route', small: `${metres(guidance.offM)} away` }
          : guidance.state === 'off'
            ? { big: 'Off the route', small: `The route is ${metres(guidance.offM)} away. See the map.` }
            : guidance.state === 'arrived'
              ? { big: 'You’re there', small: plan.name }
              : {
                  big: guidance.next ? guidance.next.text.replace(/\.$/, '') : 'Follow the route to the end',
                  small: `${guidance.next ? `In ${metres(guidance.next.inM)}. ` : ''}${metres(guidance.remainingM)} left`,
                };

  return (
    <Page background={paused ? colors.accent : colors.bg}>
      {idle && (
        <Pressable accessibilityRole="button" onPress={onSteps} hitSlop={8} style={styles.steps}>
          <Text style={[styles.small, { color: colors.soft }]}>
            {stepsToday === null ? 'Count my steps' : `${formatSteps(stepsToday)} steps today`}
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
          onPress={() => setShowMap(true)}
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
            <Stat value={formatDistance(distance)} label="km" color={fg} size={40} />
            <Stat value={formatDuration(time)} label="Time" color={fg} size={40} />
            <Stat value={pace} label="Pace /km" color={fg} size={40} />
          </View>
          <RouteMap path={tracker?.path ?? []} follow={recorder.lastPoint} plan={plan?.line} />
        </View>
      ) : (
        <View style={styles.middle}>
          <Dial progress={(distance % 1000) / 1000} line={fg} highlight={strong}>
            <Text style={[styles.distance, { color: fg }]}>{formatDistance(distance)}</Text>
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
                <Stat value={formatDuration(time)} label="Time" color={fg} size={direction ? 60 : 84} />
              </View>
              <View style={styles.row}>
                <Stat value={pace} label="Pace /km" color={fg} />
                <Stat value={formatPace(averageSpeed(distance, time))} label="Average /km" color={fg} />
                {perMinute !== null && <Stat value={String(perMinute)} label="Steps /min" color={fg} />}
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

      {spokenText && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {spokenText}
        </Text>
      )}

      <View style={styles.actions}>
        <MusicBar color={fg} onOpen={onMusic} />
        {!idle && (
          <View style={styles.links}>
            <Button kind="text" label={showMap ? 'Show numbers' : 'Show map'} color={fg} onPress={() => setShowMap(!showMap)} />
{music.queue.length ? (
              <Button kind="text" label={music.talking ? 'Music up' : 'Talk'} color={fg} onPress={() => setTalking(!music.talking)} />
            ) : (
              <Button kind="text" label="Music" color={fg} onPress={onMusic} />
            )}
            <Button kind="text" label={voice.status === 'listening' ? 'Cancel' : 'Voice'} color={fg} onPress={listen} />
          </View>
        )}
        {!idle && showMap && !plan && (tracker?.distanceM ?? 0) > 200 && (
          <Button kind="text" label={finding ? 'Finding the way…' : 'Guide me back to the start'} color={fg} onPress={wayBack} />
        )}
        {!idle && showMap && plan && <Button kind="text" label="Stop directions" color={fg} onPress={clearRoute} />}
        {idle && (
          <>
            {plan ? (
              <View style={styles.route}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.routeName}>{plan.name}</Text>
                  <Text style={[styles.small, { color: colors.soft }]}>{kilometres(plan.lengthM)}, with directions</Text>
                </View>
                <Button kind="text" label="Remove" onPress={clearRoute} />
              </View>
            ) : (
              <Button kind="outline" label="Plan a route" onPress={onRoute} />
            )}
            <Button
              big
              label={allowed ? 'Start run' : 'Phone setup'}
              color={strong}
              textColor={onStrong}
              onPress={allowed ? startRun : onSetup}
            />
            <View style={styles.links}>
              <Button kind="text" label="Runs" color={fg} onPress={onRuns} />
              <Button kind="text" label="Progress" color={fg} onPress={onProgress} />
              <Button kind="text" label="Music" color={fg} onPress={onMusic} />
              <Button kind="text" label="Settings" color={fg} onPress={onSettings} />
            </View>
          </>
        )}
        {status === 'recording' && (
          <Button big label="Pause" color={strong} textColor={onStrong} onPress={pauseRun} />
        )}
        {paused && (
          <>
            <Button big label="Resume" color={strong} textColor={onStrong} onPress={resumeRun} />
            <Button
              kind="outline"
              color={strong}
              label="Finish run"
              onPress={() => {
                const id = finishRun();
                if (id !== null) onFinished(id);
              }}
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
  links: { flexDirection: 'row', justifyContent: 'space-around' },
}));
