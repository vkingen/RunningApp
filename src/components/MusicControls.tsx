import { Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { nextSong, previousSong, togglePlay, useMusic } from '../music';
import { themed, useLook } from '../theme';

type Icon = 'play' | 'pause' | 'next' | 'previous';

export function IconButton({ icon, label, color, onPress, size = 28, box = 48 }: {
  icon: Icon;
  label: string;
  color: string;
  onPress: () => void;
  size?: number;
  /** How big the area is that you can tap */
  box?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        { width: box, height: box, alignItems: 'center', justifyContent: 'center' },
        pressed && { opacity: 0.5 },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {icon === 'play' && <Path d="M7 4 L20 12 L7 20 Z" fill={color} />}
        {icon === 'pause' && (
          <>
            <Rect x={6} y={4} width={4} height={16} fill={color} />
            <Rect x={14} y={4} width={4} height={16} fill={color} />
          </>
        )}
        {icon === 'next' && (
          <>
            <Path d="M5 5 L16 12 L5 19 Z" fill={color} />
            <Rect x={17} y={5} width={2.5} height={14} fill={color} />
          </>
        )}
        {icon === 'previous' && (
          <>
            <Path d="M19 5 L8 12 L19 19 Z" fill={color} />
            <Rect x={4.5} y={5} width={2.5} height={14} fill={color} />
          </>
        )}
      </Svg>
    </Pressable>
  );
}

/** What's playing, with controls. Shown while a run is recorded. */
export function MusicBar({ color, onOpen }: { color: string; onOpen: () => void }) {
  const styles = useStyles();
  const music = useMusic();
  const song = music.queue[music.index];
  if (!song) return null;
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityHint="Opens your music" onPress={onOpen} style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.title, { color }]}>
          {song.title}
        </Text>
        {song.artist && (
          <Text numberOfLines={1} style={[styles.artist, { color }]}>
            {song.artist}
          </Text>
        )}
      </Pressable>
      <Transport color={color} />
    </View>
  );
}

export function Transport({ color, large = false }: { color: string; large?: boolean }) {
  const { playing } = useMusic();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: large ? 16 : 0 }}>
      <IconButton icon="previous" label="Previous song" color={color} onPress={previousSong} size={large ? 32 : 24} />
      <IconButton
        icon={playing ? 'pause' : 'play'}
        label={playing ? 'Pause music' : 'Play music'}
        color={color}
        onPress={togglePlay}
        size={large ? 44 : 28}
      />
      <IconButton icon="next" label="Next song" color={color} onPress={nextSong} size={large ? 32 : 24} />
    </View>
  );
}

const useStyles = themed(({ fonts }) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.textBold, fontSize: 17 },
  artist: { fontFamily: fonts.text, fontSize: 15 },
}));
