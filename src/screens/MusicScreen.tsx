import { useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Transport } from '../components/MusicControls';
import { count, Row } from '../components/SongRow';
import { Button, Page, Title } from '../components/ui';
import { createPlaylist, getPlaylist, listPlaylists } from '../db';
import { formatDuration } from '../lib/format';
import { loadLibrary, useLibrary } from '../library';
import { stopMusic, useMusic } from '../music';
import { openAppSettings } from '../platform/settings';
import { setAside, useRemoved } from '../removed';
import { songSource } from '../platform/songs';
import { themed, useLook } from '../theme';

type Props = { onBack: () => void; onPlaylist: (id: number) => void; onRemoved: () => void };

export function MusicScreen({ onBack, onPlaylist, onRemoved }: Props) {
  const styles = useStyles();
  const { colors } = useLook();
  const music = useMusic();
  const songs = useLibrary();
  const [message, setMessage] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const removed = useRemoved();
  const [playlists] = useState(listPlaylists);
  const from = playlists.find((p) => p.id === music.from);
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
            {from && <Button kind="text" label={`Remove from ${from.name}`} onPress={() => setAside(current, from.id)} />}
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
          <FlatList
            style={{ marginTop: 8 }}
            data={playlists}
            keyExtractor={(p) => String(p.id)}
            ListFooterComponent={removed.length ? <Row title="Removed songs" about="Still on the phone" side={count(removed.length)} onPress={onRemoved} /> : undefined}
            ListEmptyComponent={
              <Text style={styles.body}>
                {songs.length
                  ? 'No playlists yet. Make one and fill it with songs or whole folders.'
                  : 'No music files longer than a minute were found.'}
              </Text>
            }
            renderItem={({ item }) => <Row title={item.name} side={count(getPlaylist(item.id)?.songs.length ?? 0)} onPress={() => onPlaylist(item.id)} />}
          />
        )}
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {songs && (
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

const useStyles = themed(({ colors, fonts }) => ({
  now: { paddingVertical: 16, gap: 4, borderTopWidth: 1.5, borderColor: colors.line },
  nowTitle: { fontFamily: fonts.textBold, fontSize: 22, color: colors.ink },
  track: { height: 3, backgroundColor: colors.line, marginVertical: 10 },
  played: { height: 3, backgroundColor: colors.accent },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.soft, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.text, fontSize: 17, lineHeight: 25, color: colors.ink },
  message: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22, color: colors.danger, paddingVertical: 8 },
}));
