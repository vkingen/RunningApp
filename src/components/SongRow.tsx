import { Pressable, Text, View } from 'react-native';
import { formatDuration } from '../lib/format';
import type { Folder, Song } from '../lib/songs';
import { themed, useLook } from '../theme';

export const ROW = 60;
export const rowLayout = (_: unknown, index: number) => ({ length: ROW, offset: ROW * index, index });

type Props = {
  title: string;
  about?: string | null;
  /** At the end of the row */
  side?: string;
  active?: boolean;
  /** Shows a box to tick */
  ticked?: boolean;
  onPress?: () => void;
  children?: React.ReactNode;
};

/** One line in a list of songs, folders or playlists. */
export function Row({ title, about, side, active, ticked, onPress, children }: Props) {
  const styles = useStyles();
  const { colors } = useLook();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole={ticked === undefined ? 'button' : 'checkbox'}
        accessibilityState={{ checked: ticked }}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}
      >
        {ticked !== undefined && (
          <View style={[styles.box, ticked && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
            {ticked && <Text style={styles.tick}>✓</Text>}
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.title, active && { color: colors.accent }]}>{title}</Text>
          {!!about && <Text numberOfLines={1} style={styles.soft}>{about}</Text>}
        </View>
        {!!side && <Text style={styles.soft}>{side}</Text>}
      </Pressable>
      {children}
    </View>
  );
}

export const songProps = (s: Song) => ({ title: s.title, about: s.artist, side: s.duration ? formatDuration(s.duration * 1000) : '' });
export const folderProps = (f: Folder) => ({ title: f.name, about: f.inside, side: count(f.songs.length) });
export const count = (n: number) => `${n} song${n === 1 ? '' : 's'}`;

const useStyles = themed(({ colors, fonts }) => ({
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.line },
  main: { flex: 1, height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  soft: { fontFamily: fonts.text, fontSize: 15, color: colors.soft, fontVariant: ['tabular-nums'] },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  tick: { fontFamily: fonts.textBold, fontSize: 16, lineHeight: 20, color: colors.onAccent },
}));
