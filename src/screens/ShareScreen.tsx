import { useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type Svg from 'react-native-svg';
import { CARD, RunCard } from '../components/RunCard';
import { Button, Page, Title, Toggle } from '../components/ui';
import { getRun, isOn, replay } from '../db';
import { shareGpx } from '../files';
import { averageSpeed, defaultName, fileStamp, formatDate, formatDistance, formatDuration, formatPace } from '../lib/format';
import { withoutEnds } from '../lib/geo';
import { showError } from '../platform/files';
import { sharePicture } from '../platform/picture';
import { themed } from '../theme';

/** Shares a run as a picture, or as a file for other running apps. */
export function ShareScreen({ runId, onBack }: { runId: number; onBack: () => void }) {
  const styles = useStyles();
  const card = useRef<Svg>(null);
  const [run] = useState(() => getRun(runId));
  const [hide, setHide] = useState(() => isOn('hideEnds'));
  const [busy, setBusy] = useState(false);
  const path = useMemo(() => (run ? replay(run).path : []), [run]);
  const shown = useMemo(() => (hide ? withoutEnds(path, 200) : path), [path, hide]);
  if (!run) return null;

  const share = async (task: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      showError('Couldn’t share the run', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
        <Title>Share run</Title>
        <View style={styles.card}>
          <RunCard
            ref={card}
            path={shown}
            name={run.name || defaultName(run.startedAt)}
            date={formatDate(run.startedAt)}
            km={formatDistance(run.distanceM)}
            time={formatDuration(run.movingMs)}
            pace={formatPace(averageSpeed(run.distanceM, run.movingMs))}
          />
        </View>
        <Toggle
          setting="hideEnds"
          label="Hide the start and end"
          about="Leaves the first and last 200 metres out of the picture, so it doesn’t show where you live."
          onChange={() => setHide(isOn('hideEnds'))}
        />
        {hide && path.length > 1 && shown.length === 0 && <Text style={styles.body}>This run is too short to hide the ends, so the route is left out.</Text>}
        <Button kind="text" label="Share as GPX file instead" onPress={() => share(() => shareGpx(run))} />
        <Text style={styles.body}>A GPX file is for other running apps. It holds the whole route, with the start and end.</Text>
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        <Button label={busy ? 'One moment…' : 'Share picture'} onPress={() => share(() => sharePicture(card.current!, `run-${fileStamp(run.startedAt)}.png`))} />
        <Button label="Back" kind="outline" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  card: { width: '100%', aspectRatio: CARD.width / CARD.height, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  body: { fontFamily: fonts.text, fontSize: 15, lineHeight: 21, color: colors.soft },
}));
