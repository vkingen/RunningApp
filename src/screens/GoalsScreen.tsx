import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { FormChart } from '../components/FormChart';
import { Button, Choices, Page, Section, Stepper, Title } from '../components/ui';
import { config } from '../config';
import { listEfforts, listRuns, raceGoal, saveRaceGoal, setSetting, stepGoal, weeklyGoalKm, weeklyGoalRuns } from '../db';
import { weeklyTotals } from '../lib/analysis';
import { formatDistance, formatDuration, formatPace, formatShortDate, recordName } from '../lib/format';
import { dayOf, formatSteps } from '../lib/steps';
import { block, dayFrom, formOverTime, goalStreak, outlook, predict, estimate, remarks, type RaceGoal } from '../lib/training';
import { useSteps } from '../steps';
import { themed } from '../theme';

const DAY = 86_400_000;
const distances = config.recordDistances.filter((d) => d >= 5000);

/** What you are working towards, and what your runs say about it. */
export function GoalsScreen({ onBack, onSteps, onProgress }: { onBack: () => void; onSteps: () => void; onProgress: () => void }) {
  const styles = useStyles();
  const [now] = useState(Date.now);
  const [runs] = useState(listRuns);
  const [efforts] = useState(listEfforts);
  const [km, setKm] = useState(weeklyGoalKm);
  const [times, setTimes] = useState(weeklyGoalRuns);
  const [race, setRace] = useState(raceGoal);
  const { status, days } = useSteps();

  const week = weeklyTotals(runs, now, 1)[0];
  const streak = goalStreak(runs, now, km, times);
  const distance = race?.distance ?? 5000;
  const form = useMemo(() => formOverTime(runs, efforts, distance, now), [distance]);
  const look = race && outlook(race, runs, efforts, now);
  const last = block(runs, now);
  const before = block(runs, now - 28 * DAY);
  const notes = remarks(runs, now);
  const today = days.get(dayOf(now)) ?? 0;

  const changeRace = (next: RaceGoal | null) => {
    setRace(next);
    saveRaceGoal(next);
  };
  const startRace = () => {
    const guess = estimate(runs, efforts, 5000, now - 42 * DAY, now + 1) ?? 30 * 60_000;
    // A little faster than you are now, on a round number
    changeRace({ distance: 5000, ms: Math.floor((guess * 0.97) / 30_000) * 30_000, day: dayFrom(now, 56) });
  };
  const timeStep = distance > 15_000 ? 60_000 : distance > 7000 ? 30_000 : 15_000;

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
        <Title>Goals</Title>

        <Section title="This week">
          <Bar label={`${formatDistance(week.distanceM)} of ${km} km`} part={week.distanceM / (km * 1000)} />
          <Stepper
            text={`${km} km`}
            name="weekly distance"
            onChange={(by) => {
              const next = Math.min(200, Math.max(1, km + by));
              setKm(next);
              setSetting('weeklyGoalKm', String(next));
            }}
          />
          <Bar label={`${week.runs} of ${times} ${times === 1 ? 'run' : 'runs'}`} part={week.runs / times} />
          <Stepper
            text={`${times} ${times === 1 ? 'run' : 'runs'}`}
            name="weekly runs"
            onChange={(by) => {
              const next = Math.min(14, Math.max(1, times + by));
              setTimes(next);
              setSetting('weeklyGoalRuns', String(next));
            }}
          />
          {streak > 0 && <Text style={styles.body}>{streak === 1 ? 'One week' : `${streak} weeks in a row`} with both goals reached.</Text>}
        </Section>

        <Section title="Steps today">
          {status === 'on' ? (
            <Bar label={`${formatSteps(today)} of ${formatSteps(stepGoal())}`} part={today / stepGoal()} />
          ) : (
            <Text style={styles.body}>Counting is off.</Text>
          )}
          <Button kind="outline" label={status === 'on' ? 'Steps by day' : 'Turn on steps'} onPress={onSteps} />
        </Section>

        <Section title="A time to beat">
          {!race || !look ? (
            <>
              <Text style={styles.body}>Pick a distance, a time and a day. The app compares it with what you run now.</Text>
              <Button label="Set a goal" onPress={startRace} />
            </>
          ) : (
            <>
              <Choices
                value={String(race.distance)}
                options={distances.map((d) => ({ id: String(d), name: recordName(d) }))}
                onChoose={(id) => {
                  const next = Number(id);
                  changeRace({ ...race, distance: next, ms: Math.round(predict(race, next) / 60_000) * 60_000 });
                }}
              />
              <Stepper text={formatDuration(race.ms)} name="goal time" onChange={(by) => changeRace({ ...race, ms: Math.max(10 * 60_000, race.ms + by * timeStep) })} />
              <Stepper
                text={formatShortDate(race.day)}
                name="days until then"
                onChange={(by) => changeRace({ ...race, day: Math.max(dayFrom(now, 1), dayFrom(race.day, by * 7)) })}
              />
              <Text style={styles.big}>
                {look.gap === null ? 'Run 2 km or more to see how close you are' : look.gap <= 0 ? 'You can do this now' : `${(look.gap * 100).toFixed(1)}% to go`}
              </Text>
              <Text style={styles.body}>
                {look.days} days left. You need {formatPace(race.distance / (race.ms / 1000))} per km.
                {look.now !== null && ` Now you’d run about ${formatDuration(look.now)}.`}
                {look.gained !== null && Math.abs(look.gained) >= 0.005
                  ? ` In the last six weeks you got ${Math.abs(look.gained * 100).toFixed(1)}% ${look.gained > 0 ? 'faster' : 'slower'}.`
                  : ''}
                {look.longestKm * 1000 < race.distance && look.longestKm > 0
                  ? ` Your longest run lately is ${look.longestKm.toFixed(1)} km, so work on the distance too.`
                  : ''}
              </Text>
              <Button kind="text" label="Remove this goal" onPress={() => changeRace(null)} />
            </>
          )}
        </Section>

        <Section title={`Your ${recordName(distance)} form`}>
          <FormChart points={form} goalMs={race?.ms ?? null} />
          <Text style={styles.soft}>
            {form.filter((p) => p.ms !== null).length < 2
              ? 'After runs of 2 km or more in two different weeks, a chart shows whether you’re getting faster.'
              : 'An estimate from your best run of the last six weeks. Hills, heat and easy runs aren’t taken into account.'}
          </Text>
        </Section>

        <Section title="Last four weeks">
          {last.runs === 0 ? (
            <Text style={styles.body}>No runs in the last four weeks.</Text>
          ) : (
            <>
              <View style={styles.row}>
                <Text style={[styles.soft, { flex: 1.3 }]} />
                <Text style={[styles.soft, styles.cell]}>Now</Text>
                <Text style={[styles.soft, styles.cell]}>Before</Text>
              </View>
              {(
                [
                  ['Runs', String(last.runs), String(before.runs)],
                  ['Distance', `${last.km.toFixed(1)} km`, `${before.km.toFixed(1)} km`],
                  ['Longest run', `${last.longestKm.toFixed(1)} km`, `${before.longestKm.toFixed(1)} km`],
                  ['Pace', formatPace(last.speed), formatPace(before.speed)],
                  ['Steps a minute', last.cadence ? String(Math.round(last.cadence)) : '–', before.cadence ? String(Math.round(before.cadence)) : '–'],
                ] as const
              ).map(([name, a, b]) => (
                <View key={name} accessible style={styles.row}>
                  <Text style={[styles.body, { flex: 1.3 }]}>{name}</Text>
                  <Text style={[styles.bold, styles.cell]}>{a}</Text>
                  <Text style={[styles.soft, styles.cell]}>{b}</Text>
                </View>
              ))}
              <Text style={styles.soft}>“Before” is the four weeks before these.</Text>
              {notes.map((n) => (
                <Text key={n} style={styles.body}>
                  {n}
                </Text>
              ))}
            </>
          )}
          <Button kind="outline" label="Weeks, months and records" onPress={onProgress} />
        </Section>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

function Bar({ label, part }: { label: string; part: number }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={label} style={{ gap: 6 }}>
      <Text style={styles.bold}>{label}</Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(1, part) * 100}%` }]} />
      </View>
    </View>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink },
  soft: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22, color: colors.soft },
  bold: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink, fontVariant: ['tabular-nums'] },
  big: { fontFamily: fonts.number, fontSize: 40 * fonts.scale, color: colors.accent, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cell: { flex: 1, textAlign: 'right' },
  track: { height: 14, borderRadius: 7, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 14, borderRadius: 7, backgroundColor: colors.accent },
}));
