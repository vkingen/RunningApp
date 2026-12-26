import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TrackOval } from '../components/TrackOval';
import { Button, Page, Stat } from '../components/ui';
import { config } from '../config';
import { deleteRun, type SavedRun } from '../db';
import { averageSpeed, formatDate, formatDistance, formatDuration, formatPace } from '../lib/format';
import { colors, fonts } from '../theme';

type Props = { run: SavedRun; onClose: () => void; onSetup: () => void };

export function SummaryScreen({ run, onClose, onSetup }: Props) {
  const gapS = Math.round(run.longestGapMs / 1000);
  const interrupted = gapS > config.gapS;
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
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.date}>{formatDate(run.startedAt)}</Text>
        <TrackOval progress={(run.distanceM % 1000) / 1000} line={colors.track} highlight={colors.track}>
          <Text style={styles.distance}>{formatDistance(run.distanceM)}</Text>
          <Text style={styles.unit}>km</Text>
        </TrackOval>
        <View style={{ flexDirection: 'row' }}>
          <Stat value={formatDuration(run.movingMs)} label="Time" color={colors.track} />
          <Stat value={formatPace(averageSpeed(run.distanceM, run.movingMs))} label="Average /km" color={colors.track} />
        </View>
        <View style={styles.gps}>
          <Text style={styles.gpsTitle}>{interrupted ? 'GPS was interrupted' : 'GPS worked the whole way'}</Text>
          <Text style={styles.body}>
            {run.pointCount} GPS points. Longest gap: {gapS} s.
            {interrupted && ' Distance during gaps is an estimate. If the screen was locked, check Phone setup.'}
          </Text>
          {interrupted && <Button kind="outline" label="Phone setup" onPress={onSetup} />}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 4 }}>
        <Button big label="Done" onPress={onClose} />
        <Button kind="text" label="Delete run" color={colors.danger} onPress={confirmDelete} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 28, flexGrow: 1, justifyContent: 'center' },
  date: { fontFamily: fonts.textBold, fontSize: 18, color: colors.ink, textAlign: 'center' },
  distance: { fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: 104, lineHeight: 104, color: colors.track },
  unit: { fontFamily: fonts.text, fontSize: 18, marginTop: -6, color: colors.track },
  gps: { borderTopWidth: 1.5, borderColor: colors.line, paddingTop: 20, gap: 10, marginHorizontal: 4 },
  gpsTitle: { fontFamily: fonts.textBold, fontSize: 18, color: colors.ink },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 24, color: colors.inkSoft },
});
