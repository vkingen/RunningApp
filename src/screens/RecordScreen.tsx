import { Location, LocationAccuracy } from 'expo-location/next';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { TrackOval } from '../components/TrackOval';
import { Button, Page, Stat } from '../components/ui';
import { config } from '../config';
import { averageSpeed, formatDistance, formatDuration, formatPace } from '../lib/format';
import {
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
import { colors, fonts } from '../theme';

type Props = { onRuns: () => void; onSetup: () => void; onFinished: (runId: number) => void };

function gpsStatus({ lastPoint, lastPointAt }: RecorderState, now: number) {
  if (!lastPoint || now - lastPointAt > 10_000) return 'Looking for GPS…';
  const acc = lastPoint.acc ?? 999;
  if (acc <= config.goodAccuracyM) return 'GPS ready';
  return acc <= config.maxAccuracyM ? 'GPS is weak' : 'GPS is too weak to measure';
}

export function RecordScreen({ onRuns, onSetup, onFinished }: Props) {
  const recorder = useRecorder();
  const { status, tracker, notice } = recorder;
  const [now, setNow] = useState(Date.now());
  const [allowed, setAllowed] = useState(true);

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
  const fg = paused ? colors.track : colors.white;
  const time = tracker?.movingMs(now) ?? 0;
  const distance = tracker?.distanceM ?? 0;
  const gps = gpsStatus(recorder, now);

  return (
    <Page background={paused ? colors.chalk : colors.track}>
      <View style={styles.top}>
        <Text accessibilityLiveRegion="polite" style={[styles.status, { color: fg }]}>
          {!allowed ? 'Location is off for this app' : paused ? 'Paused' : idle || gps !== 'GPS ready' ? gps : 'Recording'}
        </Text>
      </View>

      <View style={styles.middle}>
        <TrackOval progress={(distance % 1000) / 1000} line={fg} highlight={paused ? colors.track : colors.flag}>
          <Text style={[styles.distance, { color: fg }]}>{formatDistance(distance)}</Text>
          <Text style={[styles.unit, { color: fg }]}>km</Text>
        </TrackOval>

        {idle ? (
          <Text style={[styles.hint, { color: fg }]}>
            {!allowed
              ? 'Open Phone setup to allow precise location.'
              : gps === 'GPS ready'
                ? 'You can lock the screen during your run.'
                : 'Wait for “GPS ready” before you start. The first kilometre will be more accurate.'}
          </Text>
        ) : (
          <View style={{ gap: 28 }}>
            <View style={styles.row}>
              <Stat value={formatDuration(time)} label="Time" color={fg} size={84} />
            </View>
            <View style={styles.row}>
              <Stat value={paused ? '–:––' : formatPace(tracker?.currentSpeed(now) ?? null)} label="Pace /km" color={fg} />
              <Stat value={formatPace(averageSpeed(distance, time))} label="Average /km" color={fg} />
            </View>
          </View>
        )}
      </View>

      {notice && (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      )}

      <View style={styles.actions}>
        {idle && (
          <>
            <Button
              big
              label={allowed ? 'Start run' : 'Phone setup'}
              color={colors.white}
              textColor={colors.track}
              onPress={allowed ? startRun : onSetup}
            />
            <View style={styles.links}>
              <Button kind="text" label="Your runs" color={colors.white} onPress={onRuns} />
              <Button kind="text" label="Phone setup" color={colors.white} onPress={onSetup} />
            </View>
          </>
        )}
        {status === 'recording' && (
          <Button big label="Pause" color={colors.white} textColor={colors.track} onPress={pauseRun} />
        )}
        {paused && (
          <>
            <Button big label="Resume" onPress={resumeRun} />
            <Button
              kind="outline"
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

const styles = StyleSheet.create({
  top: { minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: fonts.textBold, fontSize: 18 },
  middle: { flex: 1, justifyContent: 'center', gap: 32, paddingHorizontal: 16 },
  distance: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 104, lineHeight: 104 },
  unit: { fontFamily: fonts.text, fontSize: 18, marginTop: -6 },
  row: { flexDirection: 'row' },
  hint: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, textAlign: 'center', maxWidth: 320, alignSelf: 'center' },
  notice: {
    fontFamily: fonts.text,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    backgroundColor: colors.flag,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  actions: { paddingHorizontal: 20, gap: 12 },
  links: { flexDirection: 'row', justifyContent: 'space-around' },
});
