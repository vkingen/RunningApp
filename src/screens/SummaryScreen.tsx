import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Linking, ScrollView, Text, TextInput, View } from 'react-native';
import { NoteCard } from '../components/NoteCard';
import { PaceChart } from '../components/PaceChart';
import { RouteMap } from '../components/RouteMap';
import { Splits } from '../components/Splits';
import { Button, Page, Section, Stat } from '../components/ui';
import { config } from '../config';
import { SummaryTop } from '../designs/SummaryTop';
import { deleteRun, describeRun, getRun, listRecords, notesOfRun, replay, type Note } from '../db';
import { paceSeries, splits } from '../lib/analysis';
import { averageSpeed, defaultName, formatDate, formatDistance, formatDuration, formatPace, formatSpeed, recordName } from '../lib/format';
import { lengths, type Place } from '../lib/geo';
import { formatSteps } from '../lib/steps';
import { chooseRoute } from '../navigation';
import { useNotes } from '../notes';
import { confirmDelete } from '../platform/files';
import { themed, useLook } from '../theme';

type Props = { runId: number; onClose: () => void; onSetup: () => void; onMap: () => void; onShare: () => void; onRunAgain: () => void; onSpot: (place: Place, name: string) => void };

export function SummaryScreen({ runId, onClose, onSetup, onMap, onShare, onRunAgain, onSpot }: Props) {
  const styles = useStyles();
  const { colors, design } = useLook();
  const [run] = useState(() => getRun(runId));
  const [name, setName] = useState(run?.name ?? '');
  const [notes, setNotes] = useState(run?.notes ?? '');
  const path = useMemo(() => (run ? replay(run).path : []), [run]);
  const every = useNotes();
  const taken = useMemo(() => notesOfRun(runId), [every, runId]);
  const marks = useMemo(() => marksOf(taken), [taken]);
  const kms = useMemo(() => splits(path), [path]);
  const pace = useMemo(() => paceSeries(path), [path]);
  const records = useMemo(() => listRecords().filter((r) => r.runId === runId), [runId]);
  if (!run) return null;

  const average = averageSpeed(run.distanceM, run.movingMs);
  const gapS = Math.round(run.longestGapMs / 1000);
  const interrupted = gapS > config.gapS;
  // Saved while typing, so nothing is lost if the app is closed.
  const save = (n: string, t: string) => {
    setName(n);
    setNotes(t);
    describeRun(run.id, n, t);
  };
  const runAgain = () => {
    const line = path.map(({ lat, lon }) => ({ lat, lon }));
    chooseRoute({ name: name || defaultName(run.startedAt), kind: 'run', line, lengthM: lengths(line)[line.length - 1], turns: [] });
    onRunAgain();
  };
  const askDelete = () =>
    confirmDelete('Delete this run?', 'This can’t be undone.', 'Delete run', () => {
      deleteRun(run.id);
      onClose();
    });

  return (
    <Page>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextInput
            accessibilityLabel="Name"
            value={name}
            onChangeText={(n) => save(n, notes)}
            placeholder={defaultName(run.startedAt)}
            placeholderTextColor={colors.accent}
            maxLength={80}
            returnKeyType="done"
            style={styles.name}
          />
          <Text style={styles.date}>{formatDate(run.startedAt)}. Tap the name to change it.</Text>

          {design !== 'classic' && <SummaryTop km={formatDistance(run.distanceM)} time={formatDuration(run.movingMs)} pace={formatPace(average)} speed={formatSpeed(average)} />}
          <View style={[styles.stats, design !== 'classic' && { display: 'none' }]}>
            <Stat value={formatDistance(run.distanceM)} label="km" color={colors.accent} size={34} />
            <Stat value={formatDuration(run.movingMs)} label="Time" color={colors.accent} size={34} />
            <Stat value={formatPace(average)} label="Avg /km" color={colors.accent} size={34} />
            <Stat value={formatSpeed(average)} label="km/h" color={colors.accent} size={34} />
          </View>

          {run.steps !== null && run.steps > 0 && (
            <Text style={[styles.body, { marginBottom: 16 }]}>
              {formatSteps(run.steps)} steps, {Math.round(run.steps / Math.max(1, run.movingMs / 60_000))} a minute, {Math.round((run.distanceM / run.steps) * 100)} cm each.
            </Text>
          )}

          {path.length > 1 && (
            <View style={{ marginBottom: 20 }}>
              <View style={styles.map}>
                <RouteMap path={path} marks={marks} onPress={onMap} />
              </View>
              <Button kind="text" label="Open map" onPress={onMap} />
            </View>
          )}

          {records.length > 0 && (
            <Section title={records.length === 1 ? 'Personal record' : 'Personal records'}>
              {records.map((r) => (
                <Text key={r.distance} style={styles.body}>
                  Fastest {recordName(r.distance).replace('Half', 'half')}: {formatDuration(r.ms)}
                </Text>
              ))}
            </Section>
          )}

          {kms.length > 0 && (
            <Section title="Pace per kilometre">
              <Splits splits={kms} />
              <Text style={styles.soft}>
                One bar for each kilometre, with the time you took for it. {kms.length > 1 ? 'The faster the kilometre, the bigger the bar. ' : ''}
                {kms.filter((k) => k.metres === 1000).length > 1 && design !== 'classic' ? 'The highlighted one is your fastest.' : ''}
              </Text>
            </Section>
          )}

          {pace.length > 1 && average !== null && (
            <Section title="Pace during the run">
              <PaceChart series={pace} average={average} />
            </Section>
          )}

          {taken.length > 0 && (
            <Section title="What you noted on the way">
              {taken.map((n) => (
                <NoteCard key={n.id} note={n} onSpot={onSpot} />
              ))}
            </Section>
          )}

          <Section title="How it went">
            <TextInput
              accessibilityLabel="How it went"
              value={notes}
              onChangeText={(t) => save(name, t)}
              placeholder="How did it feel?"
              placeholderTextColor={colors.soft}
              multiline
              maxLength={2000}
              style={styles.notes}
            />
          </Section>

          <Section title={interrupted ? 'GPS was interrupted' : 'GPS worked the whole way'}>
            <Text style={styles.body}>
              {run.pointCount} GPS points. Longest gap: {gapS} s.
              {interrupted && ' Distance during gaps is an estimate. If the screen was locked, check Phone setup.'}
            </Text>
            {interrupted && <Button kind="outline" label="Phone setup" onPress={onSetup} />}
          </Section>

          <Section title="This run">
            {path.length > 10 && <Button kind="outline" label="Run this route again" onPress={runAgain} />}
            <Button kind="text" label="Delete run" color={colors.danger} onPress={askDelete} />
          </Section>
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingTop: 12, flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button kind="outline" label="Share run" onPress={onShare} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Done" onPress={onClose} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

const marksOf = (notes: Note[]) => notes.flatMap(({ kind, lat, lon }) => (kind === 'mark' && lat !== null && lon !== null ? [{ lat, lon }] : []));

/** The whole screen as a map you can move around in. */
export function MapScreen({ runId, onBack }: { runId: number; onBack: () => void }) {
  const styles = useStyles();
  const path = useMemo(() => {
    const run = getRun(runId);
    return run ? replay(run).path : [];
  }, [runId]);
  const [marks] = useState(() => marksOf(notesOfRun(runId)));
  return (
    <Page>
      <RouteMap path={path} marks={marks} interactive />
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 4 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
        <Text style={styles.credit} onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}>
          Map: OpenFreeMap, © OpenMapTiles, data from OpenStreetMap
        </Text>
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  content: { paddingHorizontal: 20 },
  name: { fontFamily: fonts.number, fontSize: 40 * fonts.scale, color: colors.accent, paddingVertical: 0 },
  date: { fontFamily: fonts.text, fontSize: 16, color: colors.soft },
  stats: { flexDirection: 'row', marginVertical: 20 },
  map: { height: 280, borderRadius: 16, overflow: 'hidden' },
  soft: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: colors.soft },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.ink },
  notes: {
    fontFamily: fonts.text,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    backgroundColor: colors.field,
    borderRadius: 12,
    padding: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  credit: { fontFamily: fonts.text, fontSize: 13, color: colors.soft, textAlign: 'center', paddingVertical: 6 },
}));
