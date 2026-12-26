import { useEffect, useState } from 'react';
import { AppState, ScrollView, Text, View } from 'react-native';
import { Dial } from '../components/TrackOval';
import { Button, Page, Section, Stepper, Title } from '../components/ui';
import { setSetting, stepGoal } from '../db';
import { dayOf, formatSteps, lastDays, stepStreak } from '../lib/steps';
import { openAppSettings } from '../platform/settings';
import { refreshSteps, turnOnSteps, useSteps } from '../steps';
import { themed, useLook } from '../theme';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function StepsScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const { status, days } = useSteps();
  const [goal, setGoal] = useState(stepGoal);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    refreshSteps();
    const timer = setInterval(refreshSteps, 30_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshSteps());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const now = Date.now();
  const today = days.get(dayOf(now)) ?? 0;
  const week = lastDays(days, now, 14);
  const known = week.filter((d) => d.steps !== null);
  const most = Math.max(goal, ...week.map((d) => d.steps ?? 0));
  const streak = stepStreak(lastDays(days, now, 400), goal);
  const average = known.length ? known.reduce((sum, d) => sum + d.steps!, 0) / known.length : 0;
  const changeGoal = (by: number) => {
    const next = Math.min(50_000, Math.max(1000, goal + by * 500));
    setGoal(next);
    setSetting('stepGoal', String(next));
  };

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Title>Steps</Title>
        {status === 'off' && (
          <Section title="Count your steps all day">
            <Text style={styles.body}>
              Your phone counts steps by itself, also when this app is closed. It uses very little battery, needs no
              account, and the numbers stay on your phone. Counting starts when you turn it on.
            </Text>
            <Button label="Turn on steps" onPress={async () => setRefused(!(await turnOnSteps()))} />
            {refused && (
              <>
                <Text style={styles.body}>The app isn’t allowed to count. In the app’s settings, open Permissions, then Physical activity.</Text>
                <Button kind="outline" label="Open app settings" onPress={openAppSettings} />
              </>
            )}
          </Section>
        )}
        {status === 'missing' && (
          <Text style={styles.body}>
            Counting all day needs an up-to-date Google Play services on this phone. Steps during a run may still work.
          </Text>
        )}
        {status === 'on' && (
          <>
            <View style={{ marginVertical: 12 }}>
              <Dial progress={Math.min(1, today / goal)} line={colors.accent} highlight={colors.accent}>
                <Text style={styles.today}>{formatSteps(today)}</Text>
                <Text style={styles.of}>steps today</Text>
              </Dial>
            </View>
            <Stepper text={`Goal ${formatSteps(goal)}`} name="daily goal" onChange={changeGoal} />
            <View style={{ height: 24 }} />
            <Section title="Last 14 days">
              <View style={styles.bars}>
                <View style={[styles.goalLine, { bottom: 24 + (goal / most) * 120 }]} />
                {week.map((d) => (
                  <View key={d.t} accessible accessibilityLabel={`${dayOf(d.t)}: ${d.steps ?? 'not counted'}`} style={styles.day}>
                    <View
                      style={[
                        styles.bar,
                        { height: Math.max(d.steps ? 3 : 0, ((d.steps ?? 0) / most) * 120) },
                        (d.steps ?? 0) < goal && { opacity: 0.4 },
                      ]}
                    />
                    <Text style={styles.letter}>{LETTERS[new Date(d.t).getDay()]}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.body}>
                {formatSteps(average)} a day on average.
                {streak > 1 ? ` ${streak} days in a row at your goal.` : ''}
              </Text>
            </Section>
          </>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  today: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 84 * fonts.scale, lineHeight: 88, color: colors.accent },
  of: { fontFamily: fonts.text, fontSize: 17, color: colors.accent },
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 150, gap: 6 },
  goalLine: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: colors.line },
  day: { flex: 1, alignItems: 'center' },
  bar: { width: '100%', backgroundColor: colors.accent, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  letter: { fontFamily: fonts.text, fontSize: 13, lineHeight: 24, color: colors.soft },
}));
