import { useEffect, useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { Transport } from '../components/MusicControls';
import { count, folderProps, Row, rowLayout, songProps } from '../components/SongRow';
import { Button, Choices, Page, Title } from '../components/ui';
import { createPlaylist, getPlaylist, listPlaylists } from '../db';
import { formatDuration } from '../lib/format';
import { folders, search, shuffled } from '../lib/songs';
import { loadLibrary, useLibrary } from '../library';
import { playSongs, stopMusic, useMusic } from '../music';
import { openAppSettings } from '../platform/settings';
import { removeFromPlaylist, useRemoved } from '../removed';
import { songSource } from '../platform/songs';
import { themed, useLook } from '../theme';

type Tab = 'songs' | 'folders' | 'playlists';
// Remembered while the app is open, so you come back to the same list.
let lastTab: Tab = 'songs';

type Props = { onBack: () => void; onPlaylist: (id: number) => void; onRemoved: () => void };

export function MusicScreen({ onBack, onPlaylist, onRemoved }: Props) {
  const styles = useStyles();
  const { colors } = useLook();
  const music = useMusic();
  const songs = useLibrary();
  const [tab, setTab] = useState(lastTab);
  const [message, setMessage] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [text, setText] = useState('');
  const removed = useRemoved();
  const [playlists] = useState(listPlaylists);
  const from = playlists.find((p) => p.id === music.from);
  const found = useMemo(() => (songs ? search(songs, text) : []), [songs, text]);
  const folderList = useMemo(() => (songs ? folders(songs) : []), [songs]);
  const current = music.queue[music.index];

  const load = async (ask: boolean, folder = false) => {
    try {
      const result = await loadLibrary(ask, folder);
      setRefused(!result && ask && songSource === 'phone');
      setMessage(null);
    } catch (e) {
      setMessage(`Couldn’t read your music: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  useEffect(() => {
    load(false);
  }, []);

  return (
    <Page>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Title>Music</Title>

        {current && (
          <View style={styles.now}>
            <Text numberOfLines={1} style={styles.nowTitle}>
              {current.title}
            </Text>
            <Text numberOfLines={1} style={styles.soft}>
              {current.artist ? `${current.artist}, ` : ''}
              {formatDuration(music.position * 1000)}
              {music.duration > 0 && ` of ${formatDuration(music.duration * 1000)}`}
            </Text>
            <View style={styles.track}>
              <View style={[styles.played, { width: `${music.duration ? Math.min(100, (music.position / music.duration) * 100) : 0}%` }]} />
            </View>
            <Transport color={colors.accent} large />
            {from && <Button kind="text" label={`Remove from ${from.name}`} onPress={() => removeFromPlaylist(from.id, current)} />}
          </View>
        )}

        {(message ?? music.error) && <Text style={styles.message}>{message ?? music.error}</Text>}

        {!songs ? (
          <View style={{ gap: 16, paddingTop: 12 }}>
            <Text style={styles.body}>
              {songSource === 'phone'
                ? 'Play the music files on your phone while you run. It turns down by itself when the voice speaks.'
                : 'On the phone, your songs show up here by themselves. On the PC, choose a music folder or some files to try it.'}
            </Text>
            {songSource === 'files' && <Button label="Choose a music folder" onPress={() => load(true, true)} />}
            <Button
              kind={songSource === 'files' ? 'outline' : 'solid'}
              label={songSource === 'phone' ? 'Find my music' : 'Choose music files'}
              onPress={() => load(true)}
            />
            {refused && (
              <>
                <Text style={styles.body}>
                  The app isn’t allowed to see your music. In the app’s settings, open Permissions, then Music and audio.
                </Text>
                <Button kind="outline" label="Open app settings" onPress={openAppSettings} />
              </>
            )}
          </View>
        ) : (
          <>
            <Choices
              value={tab}
              options={[
                { id: 'songs', name: 'Songs' },
                { id: 'folders', name: 'Folders' },
                { id: 'playlists', name: 'Playlists' },
              ]}
              onChoose={(id) => setTab((lastTab = id))}
            />
            {tab === 'songs' && (
              <>
                <TextInput
                  accessibilityLabel="Search songs"
                  value={text}
                  onChangeText={setText}
                  placeholder={`Search ${count(songs.length)}`}
                  placeholderTextColor={colors.soft}
                  style={styles.search}
                />
                <FlatList
                  data={found}
                  keyExtractor={(s) => s.uri}
                  keyboardShouldPersistTaps="handled"
                  getItemLayout={rowLayout}
                  ListEmptyComponent={
                    <Text style={styles.body}>{songs.length ? 'No songs match.' : 'No music files longer than a minute were found.'}</Text>
                  }
                  renderItem={({ item, index }) => (
                    <Row {...songProps(item)} active={item.uri === current?.uri} onPress={() => playSongs(found, index)} />
                  )}
                />
              </>
            )}
            {tab === 'folders' && (
              <FlatList
                style={{ marginTop: 8 }}
                data={folderList}
                keyExtractor={(f) => f.path}
                getItemLayout={rowLayout}
                ListHeaderComponent={<Text style={styles.soft}>Tap a folder to play it from the start.</Text>}
                ListEmptyComponent={<Text style={styles.body}>Your music isn’t in folders.</Text>}
                renderItem={({ item }) => <Row {...folderProps(item)} onPress={() => playSongs(item.songs)} />}
              />
            )}
            {tab === 'playlists' && (
              <FlatList
                style={{ marginTop: 8 }}
                data={playlists}
                keyExtractor={(p) => String(p.id)}
                ListFooterComponent={removed.length ? <Row title="Removed songs" about="Taken out of a playlist, still on the phone" side={count(removed.length)} onPress={onRemoved} /> : undefined}
                ListEmptyComponent={<Text style={styles.body}>No playlists yet. Make one and fill it with songs or whole folders.</Text>}
                renderItem={({ item }) => <Row title={item.name} side={count(getPlaylist(item.id)?.songs.length ?? 0)} onPress={() => onPlaylist(item.id)} />}
              />
            )}
          </>
        )}
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {tab === 'songs' && found.length > 1 && <Button label="Shuffle all" onPress={() => playSongs(shuffled(found))} />}
        {songs && tab === 'playlists' && (
          <Button label="New playlist" onPress={() => onPlaylist(createPlaylist(`Playlist ${playlists.length + 1}`))} />
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label="Back" kind="outline" onPress={onBack} />
          </View>
          {current && (
            <View style={{ flex: 1 }}>
              <Button label="Stop music" kind="outline" onPress={stopMusic} />
            </View>
          )}
        </View>
      </View>
    </Page>
  );
}

const useStyles = themed(({ colors, fonts, radius }) => ({
  now: { paddingVertical: 16, gap: 4, borderTopWidth: 1.5, borderColor: colors.line },
  nowTitle: { fontFamily: fonts.textBold, fontSize: 22, color: colors.ink },
  track: { height: 3, backgroundColor: colors.line, marginVertical: 10 },
  played: { height: 3, backgroundColor: colors.accent },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.soft, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink },
  message: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.danger, paddingVertical: 8 },
  search: {
    fontFamily: fonts.text, fontSize: 17, color: colors.ink, backgroundColor: colors.field,
    borderRadius: Math.min(radius, 24), paddingHorizontal: 18, minHeight: 48, marginVertical: 8,
  },
}));
