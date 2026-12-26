import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PaceChart } from '../components/PaceChart';
import { RouteMap } from '../components/RouteMap';
import { Splits } from '../components/Splits';
import { Button, Page, Section, Stat } from '../components/ui';
import { config } from '../config';
import { deleteRun, describeRun, getRun, listRecords, replay } from '../db';
import { shareGpx } from '../files';
import { paceSeries, splits } from '../lib/analysis';
import { averageSpeed, defaultName, formatDate, formatDistance, formatDuration, formatPace, recordName } from '../lib/format';
import { colors, fonts } from '../theme';

type Props = { runId: number; onClose: () => void; onSetup: () => void; onMap: () => void };

export function SummaryScreen({ runId, onClose, onSetup, onMap }: Props) {
  const [run] = useState(() => getRun(runId));
  const [name, setName] = useState(run?.name ?? '');
  const [notes, setNotes] = useState(run?.notes ?? '');
  const path = useMemo(() => (run ? replay(run).path : []), [run]);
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
  const share = () => shareGpx(run).catch((e) => Alert.alert('Couldn’t share the run', String(e?.message ?? e)));
  const confirmDelete = () =>
    Alert.alert('Delete this run?', 'This can’t be undone.', [
      { text: 'Keep run', style: 'cancel' },
      {
        text: 'Delete run',
        style: 'destructive',
        onPress: () => {
          deleteRun(run.id);
          onClose();
        },
      },
    ]);

  return (
    <Page>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextInput
            accessibilityLabel="Name"
            value={name}
            onChangeText={(n) => save(n, notes)}
            placeholder={defaultName(run.startedAt)}
            placeholderTextColor={colors.track}
            maxLength={80}
            returnKeyType="done"
            style={styles.name}
          />
          <Text style={styles.date}>{formatDate(run.startedAt)}. Tap the name to change it.</Text>

          <View style={styles.stats}>
            <Stat value={formatDistance(run.distanceM)} label="km" color={colors.track} size={40} />
            <Stat value={formatDuration(run.movingMs)} label="Time" color={colors.track} size={40} />
            <Stat value={formatPace(average)} label="Average /km" color={colors.track} size={40} />
          </View>

          {path.length > 1 && (
            <View style={{ marginBottom: 20 }}>
              <View style={styles.map}>
                <RouteMap path={path} onPress={onMap} />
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
            </Section>
          )}

          {pace.length > 1 && average !== null && (
            <Section title="Pace during the run">
              <PaceChart series={pace} average={average} />
            </Section>
          )}

          <Section title="Notes">
            <TextInput
              accessibilityLabel="Notes"
              value={notes}
              onChangeText={(t) => save(name, t)}
              placeholder="How did it feel?"
              placeholderTextColor={colors.inkSoft}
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
            <Button kind="outline" label="Share as GPX file" onPress={share} />
            <Button kind="text" label="Delete run" color={colors.danger} onPress={confirmDelete} />
          </Section>
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <Button label="Done" onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}

/** The whole screen as a map you can move around in. */
export function MapScreen({ runId, onBack }: { runId: number; onBack: () => void }) {
  const path = useMemo(() => {
    const run = getRun(runId);
    return run ? replay(run).path : [];
  }, [runId]);
  return (
    <Page>
      <RouteMap path={path} interactive />
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 4 }}>
        <Button label="Back" kind="outline" onPress={onBack} />
        <Text style={styles.credit} onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}>
          Map: OpenFreeMap, © OpenMapTiles, data from OpenStreetMap
        </Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20 },
  name: { fontFamily: fonts.number, fontSize: 40, color: colors.track, paddingVertical: 0 },
  date: { fontFamily: fonts.text, fontSize: 16, color: colors.inkSoft },
  stats: { flexDirection: 'row', marginVertical: 20 },
  map: { height: 280, borderRadius: 16, overflow: 'hidden' },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.ink },
  notes: {
    fontFamily: fonts.text,
    fontSize: 16,
    lineHeight: 24,
    color: colors.ink,
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  credit: { fontFamily: fonts.text, fontSize: 13, color: colors.inkSoft, textAlign: 'center', paddingVertical: 6 },
});
