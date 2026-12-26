import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { count, Row, rowLayout } from '../components/SongRow';
import { Button, Page, Title } from '../components/ui';
import { formatDate } from '../lib/format';
import { samePlace } from '../lib/songs';
import { loadLibrary } from '../library';
import { songSource } from '../platform/songs';
import { deleteFromPhone, forget, putBack, useRemoved, type Removed } from '../removed';
import { themed, useLook } from '../theme';

/** Songs you took out of a playlist, so you can delete the files when it suits you. */
export function RemovedScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const removed = useRemoved();
  const [picked, setPicked] = useState<Removed[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    loadLibrary(false).catch(() => {});
  }, []);
  const isIn = (r: Removed) => picked.some((p) => samePlace(p.song, r.song));
  const chosen = removed.filter(isIn);
  const all = chosen.length === removed.length;

  const remove = async () => {
    if (songSource === 'files') return setMessage('The PC version can’t delete files. On the phone, Android asks you to confirm first.');
    try {
      const { deleted, missing } = await deleteFromPhone(chosen);
      setMessage(
        [deleted ? `${count(deleted)} deleted from the phone.` : 'Nothing was deleted.', missing ? `${count(missing)} had already gone.` : ''].filter(Boolean).join(' '),
      );
      setPicked([]);
    } catch (e) {
      setMessage(`Couldn’t delete: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Title>Removed songs</Title>
        <Text style={styles.body}>You removed these, but they’re still on your phone. Tick the ones you want to do something with.</Text>
        {message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        {removed.length > 1 && <Button kind="text" label={all ? 'Tick none' : 'Tick all'} onPress={() => setPicked(all ? [] : removed)} />}
        <FlatList
          data={removed}
          extraData={picked}
          keyExtractor={(r) => `${r.song.folder}/${r.song.file}`}
          getItemLayout={rowLayout}
          ListEmptyComponent={<Text style={styles.body}>Nothing here now.</Text>}
          renderItem={({ item }) => (
            <Row
              title={item.song.title}
              about={`${item.playlist ? `From ${item.playlist}, ` : ''}${formatDate(item.at)}`}
              ticked={isIn(item)}
              onPress={() => setPicked(isIn(item) ? picked.filter((p) => !samePlace(p.song, item.song)) : [...picked, item])}
            />
          )}
        />
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {chosen.length > 0 && (
          <>
            <Button label={`Delete ${count(chosen.length)} from the phone`} color={colors.danger} textColor={colors.bg} onPress={remove} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="Put back" onPress={() => putBack(chosen)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button kind="outline" label="Keep file" onPress={() => forget(chosen.map((r) => r.song))} />
              </View>
            </View>
          </>
        )}
        <Button kind={chosen.length ? 'text' : 'outline'} label="Back" onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts }) => ({
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft, paddingBottom: 8 },
  message: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 22, color: colors.ink, paddingVertical: 8 },
}));
