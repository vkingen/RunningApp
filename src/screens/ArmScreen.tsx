import { useEffect, useState } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { IconButton } from '../components/MusicControls';
import { Button, Page, Stat } from '../components/ui';
import { panel } from '../designs/surfaces';
import { openApp, press } from '../handsFree';
import { averageSpeed, formatDistance, formatDuration, formatPace } from '../lib/format';
import { metres } from '../lib/navigator';
import { useListening } from '../listening';
import { nextSong, previousSong, togglePlay, useMusic } from '../music';
import { useNavigation } from '../navigation';
import { useRecorder } from '../recorder';
import { themed, useLook } from '../theme';

/** What you see when you wake the locked phone during a run: a page you can tap anywhere to speak, and the music. */
export function ArmScreen() {
  const styles = useStyles();
  const look = useLook();
  const { colors, design, extra } = look;
  const { queue, index, playing } = useMusic();
  const { tracker, status } = useRecorder();
  const { guidance } = useNavigation();
  const { status: ears, heard, reply, repliedAt } = useListening();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const listening = ears !== 'idle';
  const time = tracker?.movingMs(now) ?? 0;
  const distance = tracker?.distanceM ?? 0;
  const turn = guidance?.state === 'on' && guidance.next ? `In ${metres(guidance.next.inM)}: ${guidance.next.text}` : null;
  const below = listening
    ? heard || 'Say “next song” or “how far”'
    : reply && now - repliedAt < 8000
      ? reply
      : (turn ?? (status === 'paused' ? 'The run is paused' : 'Tap anywhere, wait for the tone, then speak'));

  const song = queue[index];
  // Which colours stand out, per design
  const ink = design === 'nightfall' ? colors.accent : colors.onAccent;
  const face: ViewStyle = { backgroundColor: design === 'nightfall' ? extra.a : colors.accent, borderRadius: design === 'mint' ? 56 : 140 };

  return (
    <Page open>
      {/* Tapping anywhere starts listening, except on the music and "Open the app". */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listening ? 'Cancel listening' : 'Give a voice command'}
        onPress={press}
        style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.75 }]}
      >
        {tracker ? (
          <View style={styles.row}>
            <Stat value={formatDistance(distance)} label="km" color={colors.ink} size={44} />
            <Stat value={formatDuration(time)} label="Time" color={colors.ink} size={44} />
            <Stat value={formatPace(averageSpeed(distance, time))} label="Average /km" color={colors.ink} size={44} />
          </View>
        ) : (
          <Text style={styles.below}>This is a test. No run is being recorded.</Text>
        )}
        <View style={styles.middle}>
          <View style={[styles.button, face, listening && { backgroundColor: colors.ink }]}>
            <Text style={[styles.label, { color: listening ? colors.bg : ink }]}>
              {ears === 'listening' ? 'Listening' : ears === 'thinking' ? 'One moment' : 'Speak'}
            </Text>
          </View>
        </View>
        <Text accessibilityLiveRegion="polite" numberOfLines={3} style={styles.below}>
          {below}
        </Text>
      </Pressable>
      {song && (
        <View style={styles.music}>
          <Text numberOfLines={1} style={styles.song}>{song.title}</Text>
          <Text numberOfLines={1} style={styles.artist}>{song.artist ?? 'Unknown artist'}</Text>
          <View style={styles.controls}>
            <IconButton icon="previous" label="Previous song" color={colors.ink} onPress={previousSong} size={38} box={76} />
            <IconButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause music' : 'Play music'} color={colors.ink} onPress={togglePlay} size={48} box={76} />
            <IconButton icon="next" label="Next song" color={colors.ink} onPress={nextSong} size={38} box={76} />
          </View>
        </View>
      )}
      <Button kind="text" label="Open the app" color={design === 'nightfall' ? extra.a : colors.ink} onPress={openApp} />
    </Page>
  );
}

const useStyles = themed((look) => ({
  row: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 12 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  button: { width: 260, height: 260, maxHeight: '100%', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: look.fonts.textBold, fontSize: 40 },
  below: {
    fontFamily: look.fonts.textBold, fontSize: 22, lineHeight: 29, minHeight: 66, color: look.colors.ink,
    textAlign: 'center', paddingHorizontal: 24, paddingBottom: 8,
  },
  music: { ...panel(look), marginHorizontal: 16, paddingTop: 14, paddingBottom: 4, alignItems: 'center' },
  song: { fontFamily: look.fonts.textBold, fontSize: 21, lineHeight: 28, color: look.colors.ink },
  artist: { fontFamily: look.fonts.text, fontSize: 17, lineHeight: 23, color: look.design === 'nightfall' ? look.colors.ink : look.colors.soft },
  controls: { flexDirection: 'row', justifyContent: 'space-evenly', alignSelf: 'stretch' },
}));
