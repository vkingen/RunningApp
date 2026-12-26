import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { Transport } from '../components/MusicControls';
import { Button, Page, Title } from '../components/ui';
import { formatDuration } from '../lib/format';
import { onlySongs, search, shuffled, type Song } from '../lib/songs';
import { playSongs, stopMusic, useMusic } from '../music';
import { openAppSettings } from '../platform/settings';
import { loadSongs, songSource } from '../platform/songs';
import { themed, useLook } from '../theme';

// Kept between visits, so the list doesn't have to load again during a run.
let known: Song[] | null = null;

export function MusicScreen({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const music = useMusic();
  const [songs, setSongs] = useState(known);
  const [message, setMessage] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const [text, setText] = useState('');
  const found = useMemo(() => (songs ? search(songs, text) : []), [songs, text]);
  const current = music.queue[music.index];

  const load = async (ask: boolean) => {
    try {
      const result = await loadSongs(ask);
      if (result) {
        known = onlySongs(result);
        setSongs(known);
        setRefused(false);
      } else if (ask && songSource === 'phone') {
        setRefused(true);
      }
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
          </View>
        )}

        {(message ?? music.error) && <Text style={styles.message}>{message ?? music.error}</Text>}

        {!songs ? (
          <View style={{ gap: 16, paddingTop: 12 }}>
            <Text style={styles.body}>
              {songSource === 'phone'
                ? 'Play the music files on your phone while you run. It turns down by itself when the voice speaks.'
                : 'On the phone, your songs show up here by themselves. On the PC, choose some music files to try it.'}
            </Text>
            <Button label={songSource === 'phone' ? 'Find my music' : 'Choose music files'} onPress={() => load(true)} />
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
            <TextInput
              accessibilityLabel="Search songs"
              value={text}
              onChangeText={setText}
              placeholder={`Search ${songs.length} songs`}
              placeholderTextColor={colors.soft}
              style={styles.search}
            />
            <FlatList
              data={found}
              keyExtractor={(s) => s.uri}
              keyboardShouldPersistTaps="handled"
              getItemLayout={(_, index) => ({ length: 60, offset: 60 * index, index })}
              ListEmptyComponent={
                <Text style={styles.body}>{songs.length ? 'No songs match.' : 'No music files longer than a minute were found.'}</Text>
              }
              renderItem={({ item, index }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => playSongs(found, index)}
                  style={({ pressed }) => [styles.song, pressed && { opacity: 0.6 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.songTitle, item.uri === current?.uri && { color: colors.accent }]}>
                      {item.title}
                    </Text>
                    {item.artist && (
                      <Text numberOfLines={1} style={styles.soft}>
                        {item.artist}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.soft}>{item.duration ? formatDuration(item.duration * 1000) : ''}</Text>
                </Pressable>
              )}
            />
          </>
        )}
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, gap: 10 }}>
        {found.length > 1 && <Button label="Shuffle all" onPress={() => playSongs(shuffled(found))} />}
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
  song: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: colors.line },
  songTitle: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
}));
