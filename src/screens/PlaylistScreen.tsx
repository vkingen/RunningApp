import { useEffect, useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { count, folderProps, Row, rowLayout, songProps } from '../components/SongRow';
import { Button, Choices, Page, Title } from '../components/ui';
import { deletePlaylist, getPlaylist, updatePlaylist } from '../db';
import { formatDuration } from '../lib/format';
import { addSongs, findAgain, folders, search, shuffled, type Song } from '../lib/songs';
import { loadLibrary, useLibrary } from '../library';
import { playSongs, useMusic } from '../music';
import { confirmDelete } from '../platform/files';
import { forget, removeFromPlaylist } from '../removed';
import { themed, useLook } from '../theme';

type Props = { id: number; onBack: () => void; onAdd: () => void };

export function PlaylistScreen({ id, onBack, onAdd }: Props) {
  const styles = useStyles();
  const { colors } = useLook();
  const library = useLibrary();
  const music = useMusic();
  const [list, setList] = useState(() => getPlaylist(id));
  const [name, setName] = useState(list?.name ?? '');
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!library) loadLibrary(false).catch(() => {});
  }, []);
  const here = useMemo(() => (list && library ? findAgain(list.songs, library) : []), [list, library]);
  if (!list) return null;

  const change = (next: Partial<typeof list>) => {
    const changed = { ...list, ...next };
    setList(changed);
    updatePlaylist(changed);
  };
  const missing = library ? list.songs.length - here.length : 0;
  const total = list.songs.reduce((sum, s) => sum + (s.duration ?? 0), 0);
  const play = (songs: Song[], from = 0) => {
    if (songs.length) playSongs(songs, from, id);
    else setMessage(library ? 'None of these songs are on this device any more.' : 'Open Music first, so the app can find your songs.');
  };
  const swap = (i: number) => {
    const songs = [...list.songs];
    [songs[i - 1], songs[i]] = [songs[i], songs[i - 1]];
    change({ songs });
  };

  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <TextInput
          accessibilityLabel="Name of the playlist"
          value={name}
          onChangeText={(next) => {
            setName(next);
            // An empty box is fine while you type. The old name stays until there is a new one.
            if (next.trim()) change({ name: next.trim() });
          }}
          onBlur={() => !name.trim() && setName(list.name)}
          selectTextOnFocus
          maxLength={40}
          placeholder="Name of the playlist"
          placeholderTextColor={colors.soft}
          style={styles.name}
        />
        <Text style={styles.soft}>
          {count(list.songs.length)}
          {total ? `, ${formatDuration(total * 1000)}` : ''}
          {missing ? `. ${count(missing)} not found on this device.` : ''}
        </Text>
        {message && <Text style={styles.body}>{message}</Text>}
        <FlatList
          style={{ marginTop: 8 }}
          data={list.songs}
          keyExtractor={(s) => s.uri}
          getItemLayout={rowLayout}
          ListEmptyComponent={<Text style={styles.body}>Empty so far. Tap Add music to search your songs or add whole folders.</Text>}
          renderItem={({ item, index }) => (
            <Row
              {...songProps(item)}
              side=""
              active={music.queue[music.index]?.file === item.file}
              onPress={() => {
                const from = here.findIndex((s) => s.file === item.file);
                if (from >= 0) play(here, from);
                else play([]);
              }}
            >
              {index > 0 && <Button kind="text" label="↑" accessibilityLabel={`Move ${item.title} up`} onPress={() => swap(index)} />}
              <Button
                kind="text"
                label="✕"
                accessibilityLabel={`Remove ${item.title}`}
                onPress={() => {
                  removeFromPlaylist(id, item);
                  setList(getPlaylist(id));
                  setMessage(`Removed ${item.title}. It’s kept under Music, Playlists, Removed songs.`);
                }}
              />
            </Row>
          )}
        />
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {list.songs.length > 0 && (
          <View style={styles.pair}>
            <View style={{ flex: 1 }}>
              <Button label="Play" onPress={() => play(here)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Shuffle" onPress={() => play(shuffled(here))} />
            </View>
          </View>
        )}
        <Button kind={list.songs.length ? 'outline' : 'solid'} label="Add music" onPress={onAdd} />
        <View style={styles.pair}>
          <View style={{ flex: 1 }}>
            <Button kind="text" label="Back" onPress={onBack} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              kind="text"
              label="Delete playlist"
              color={colors.danger}
              onPress={() =>
                confirmDelete('Delete this playlist?', 'Your music files stay on the phone.', 'Delete', () => {
                  deletePlaylist(id);
                  onBack();
                })
              }
            />
          </View>
        </View>
      </View>
    </Page>
  );
}

/** Search the phone and tick songs, or tick whole folders. Nothing is added until you say so. */
export function AddMusicScreen({ id, onBack }: { id: number; onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const library = useLibrary() ?? [];
  const [list] = useState(() => getPlaylist(id));
  const [tab, setTab] = useState<'folders' | 'songs'>('songs');
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<Song[]>([]);
  const found = useMemo(() => search(library, text), [library, text]);
  const allFolders = useMemo(() => folders(library), [library]);
  const shownFolders = allFolders.filter((f) => f.path.toLowerCase().includes(text.trim().toLowerCase()));
  const have = useMemo(() => new Set(findAgain(list?.songs ?? [], library).map((s) => s.uri)), [list, library]);
  const picked = useMemo(() => new Set(chosen.map((s) => s.uri)), [chosen]);

  const toggle = (songs: Song[]) => {
    const all = songs.every((s) => picked.has(s.uri) || have.has(s.uri));
    const uris = new Set(songs.map((s) => s.uri));
    setChosen(all ? chosen.filter((s) => !uris.has(s.uri)) : addSongs(chosen, songs.filter((s) => !have.has(s.uri))));
  };
  const isIn = (s: Song) => picked.has(s.uri) || have.has(s.uri);

  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Title>Add music</Title>
        <Choices
          value={tab}
          options={[
            { id: 'songs', name: 'Songs' },
            { id: 'folders', name: 'Whole folders' },
          ]}
          onChoose={(next) => {
            setTab(next);
            setText('');
          }}
        />
        <TextInput
          accessibilityLabel={tab === 'songs' ? 'Search songs' : 'Search folders'}
          value={text}
          onChangeText={setText}
          placeholder={tab === 'songs' ? `Search ${count(library.length)}` : `Search ${allFolders.length} folders`}
          placeholderTextColor={colors.soft}
          style={styles.search}
        />
        {tab === 'songs' ? (
          <FlatList
            data={found}
            extraData={picked}
            keyExtractor={(s) => s.uri}
            keyboardShouldPersistTaps="handled"
            getItemLayout={rowLayout}
            ListEmptyComponent={<Text style={styles.body}>No songs match.</Text>}
            renderItem={({ item }) => <Row {...songProps(item)} ticked={isIn(item)} onPress={have.has(item.uri) ? undefined : () => toggle([item])} />}
          />
        ) : (
          <FlatList
            data={shownFolders}
            extraData={picked}
            keyExtractor={(f) => f.path}
            keyboardShouldPersistTaps="handled"
            getItemLayout={rowLayout}
            ListEmptyComponent={<Text style={styles.body}>No folders match.</Text>}
            renderItem={({ item }) => <Row {...folderProps(item)} ticked={item.songs.every(isIn)} onPress={() => toggle(item.songs)} />}
          />
        )}
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {chosen.length > 0 && (
          <Button
            label={`Add ${count(chosen.length)}`}
            onPress={() => {
              if (list) updatePlaylist({ ...list, songs: addSongs(list.songs, chosen) });
              // Chosen again, so it no longer waits to be deleted.
              forget(chosen);
              onBack();
            }}
          />
        )}
        <Button kind="outline" label={chosen.length ? 'Cancel' : 'Back'} onPress={onBack} />
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  name: { fontFamily: fonts.textBold, fontSize: 32, color: colors.ink, paddingVertical: 12, minHeight: 56 },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.soft },
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink, paddingVertical: 8 },
  pair: { flexDirection: 'row', gap: 10 },
  search: {
    fontFamily: fonts.text, fontSize: 17, color: colors.ink, backgroundColor: colors.field,
    borderRadius: Math.min(radius, 24), paddingHorizontal: 18, minHeight: 48, marginVertical: 8,
  },
}));
