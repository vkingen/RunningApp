import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Dial } from '../components/TrackOval';
import { Button, Page, Section, Stepper, Title } from '../components/ui';
import { WeekBars } from '../components/WeekBars';
import { listRecords, listRuns, setSetting, weeklyGoalKm } from '../db';
import { monthTotal, weeklyTotals, type Total } from '../lib/analysis';
import { formatDistance, formatDuration, formatShortDate, monthName, recordName } from '../lib/format';
import { config } from '../config';
import { themed, useLook } from '../theme';

export function ProgressScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (runId: number) => void }) {
  const styles = useStyles();
  const { colors } = useLook();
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
          <Dial progress={Math.min(1, thisWeek / (goal * 1000))} line={colors.accent} highlight={colors.accent}>
            <Text style={styles.week}>{formatDistance(thisWeek)}</Text>
            <Text style={styles.of}>of {goal} km this week</Text>
          </Dial>
        </View>
        <View style={styles.goal}>
          <Stepper text={left > 0 ? `${(left / 1000).toFixed(1)} km to go` : 'Goal reached'} name="weekly goal" onChange={changeGoal} />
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
  const styles = useStyles();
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

const useStyles = themed(({ colors, fonts, radius }) => ({
  week: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 84 * fonts.scale, lineHeight: 88, color: colors.accent },
  of: { fontFamily: fonts.text, fontSize: 17, color: colors.accent },
  goal: { marginBottom: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', minHeight: 32, gap: 12 },
  label: { fontFamily: fonts.text, fontSize: 17, color: colors.ink },
  value: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, fontVariant: ['tabular-nums'] },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.soft },
}));
