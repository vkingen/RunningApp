import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrackOval } from '../components/TrackOval';
import { Button, Page, Section, Title } from '../components/ui';
import { WeekBars } from '../components/WeekBars';
import { listRecords, listRuns, setSetting, weeklyGoalKm } from '../db';
import { monthTotal, weeklyTotals, type Total } from '../lib/analysis';
import { formatDistance, formatDuration, formatShortDate, monthName, recordName } from '../lib/format';
import { config } from '../config';
import { colors, fonts } from '../theme';

export function ProgressScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (runId: number) => void }) {
  const [runs] = useState(listRuns);
  const [records] = useState(listRecords);
  const [goal, setGoal] = useState(weeklyGoalKm);
  const [now] = useState(Date.now);

  const weeks = weeklyTotals(runs, now, 8);
  const thisWeek = weeks[weeks.length - 1].distanceM;
  const left = goal * 1000 - thisWeek;
  const changeGoal = (by: number) => {
    const next = Math.min(200, Math.max(1, goal + by));
    setGoal(next);
    setSetting('weeklyGoalKm', String(next));
  };

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Title>Progress</Title>
        <View style={{ marginVertical: 12 }}>
          <TrackOval progress={Math.min(1, thisWeek / (goal * 1000))} line={colors.track} highlight={colors.track}>
            <Text style={styles.week}>{formatDistance(thisWeek)}</Text>
            <Text style={styles.of}>of {goal} km this week</Text>
          </TrackOval>
        </View>
        <View style={styles.goal}>
          <Step label="−" name="Lower weekly goal" onPress={() => changeGoal(-1)} />
          <Text style={styles.goalText}>{left > 0 ? `${(left / 1000).toFixed(1)} km to go` : 'Goal reached'}</Text>
          <Step label="+" name="Raise weekly goal" onPress={() => changeGoal(1)} />
        </View>

        <Section title="Last 8 weeks">
          <WeekBars weeks={weeks} goalKm={goal} />
        </Section>

        <Section title="Months">
          {[0, 1].map((ago) => (
            <Month key={ago} total={monthTotal(runs, now, ago)} />
          ))}
        </Section>

        <Section title="Personal records">
          {config.recordDistances.map((distance) => {
            const r = records.find((x) => x.distance === distance);
            return (
              <Pressable key={distance} disabled={!r} accessibilityRole="button" onPress={() => r && onOpen(r.runId)} style={styles.row}>
                <Text style={styles.label}>{recordName(distance)}</Text>
                {r ? (
                  <Text style={styles.value}>
                    {formatDuration(r.ms)}
                    <Text style={styles.soft}>  {formatShortDate(r.startedAt)}</Text>
                  </Text>
                ) : (
                  <Text style={styles.soft}>Not run yet</Text>
                )}
              </Pressable>
            );
          })}
          <Text style={styles.soft}>Your fastest stretch within any run, stops included.</Text>
        </Section>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

function Month({ total }: { total: Total }) {
  return (
    <View accessible style={styles.row}>
      <Text style={styles.label}>{monthName(total.start)}</Text>
      <Text style={styles.value}>
        {formatDistance(total.distanceM)} km
        <Text style={styles.soft}>
          {'  '}
          {total.runs} {total.runs === 1 ? 'run' : 'runs'}, {formatDuration(total.movingMs)}
        </Text>
      </Text>
    </View>
  );
}

function Step({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  week: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 84, lineHeight: 88, color: colors.track },
  of: { fontFamily: fonts.text, fontSize: 17, color: colors.track },
  goal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 24 },
  goalText: { fontFamily: fonts.textBold, fontSize: 18, color: colors.ink, minWidth: 130, textAlign: 'center' },
  step: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.textBold, fontSize: 24, lineHeight: 28, color: colors.track },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', minHeight: 32, gap: 12 },
  label: { fontFamily: fonts.text, fontSize: 17, color: colors.ink },
  value: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, fontVariant: ['tabular-nums'] },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.inkSoft },
});
