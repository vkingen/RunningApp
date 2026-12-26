import type { ReactNode } from 'react';
import { Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useLook } from '../theme';
import type { Run } from '../useRun';

/** Small parts the designs share. */

export type RunView = { run: Run };

/** Something to tap, with a name for screen readers. */
export function Tap({ label, onPress, style, children }: { label: string; onPress: () => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.65 }]}>
      {children}
    </Pressable>
  );
}

/**
 * A number or word that has to fit. `chars` is how many characters fit at this size; longer text gets smaller,
 * so 12.34 km and an hour of running look as calm as the first minutes.
 */
export function Big({ children, size, chars = 99, color, style }: { children: string; size: number; chars?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const { fonts, colors } = useLook();
  const s = size * Math.min(1, chars / Math.max(1, children.length));
  return (
    <Text
      numberOfLines={1}
      style={[{ fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: s, lineHeight: s * 1.12, letterSpacing: -s * 0.03, color: color ?? colors.ink }, style]}
    >
      {children}
    </Text>
  );
}

export function Small({ children, color, size = 16, bold = false, lines, style }: { children: ReactNode; color?: string; size?: number; bold?: boolean; lines?: number; style?: StyleProp<TextStyle> }) {
  const { fonts, colors } = useLook();
  return (
    <Text numberOfLines={lines} style={[{ fontFamily: bold ? fonts.textBold : fonts.text, fontSize: size, lineHeight: size * 1.35, color: color ?? colors.ink }, style]}>
      {children}
    </Text>
  );
}

export type IconName = 'mic' | 'pause' | 'next' | 'left' | 'right' | 'straight' | 'route' | 'map' | 'talk' | 'music' | 'play' | 'stop' | 'steps';

export function Icon({ name, size, color, thin = false }: { name: IconName; size: number; color: string; thin?: boolean }) {
  const w = thin ? 1.3 : 2;
  const line = { stroke: color, strokeWidth: w, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const solid = thin ? line : ({ fill: color } as const);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'mic' && (
        <>
          <Rect x={9} y={3} width={6} height={11} rx={3} {...solid} />
          <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" {...line} />
        </>
      )}
      {name === 'pause' && (
        <>
          <Rect x={5.5} y={4} width={4.6} height={16} rx={1.4} {...solid} />
          <Rect x={13.9} y={4} width={4.6} height={16} rx={1.4} {...solid} />
        </>
      )}
      {name === 'play' && <Path d="M7 4.5v15l12-7.5z" {...solid} />}
      {name === 'stop' && <Rect x={5.5} y={5.5} width={13} height={13} rx={2} {...solid} />}
      {name === 'next' && <Path d="M5 5v14l10-7zM16.5 5h2.5v14h-2.5z" {...solid} />}
      {name === 'left' && <Path d="M18 20v-7a4 4 0 0 0-4-4H5M9.5 4.5 5 9l4.5 4.5" {...line} strokeWidth={thin ? 1.6 : 2.6} />}
      {name === 'right' && <Path d="M6 20v-7a4 4 0 0 1 4-4h9M14.5 4.5 19 9l-4.5 4.5" {...line} strokeWidth={thin ? 1.6 : 2.6} />}
      {name === 'straight' && <Path d="M12 20V4M6.5 9.5 12 4l5.5 5.5" {...line} strokeWidth={thin ? 1.6 : 2.6} />}
      {name === 'route' && <Path d="M4 19v-6h3V8h4V4h6v5h3v6h-5v4z" {...line} />}
      {name === 'map' && <Path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14" {...line} />}
      {name === 'talk' && <Path d="M4 5h16v11h-9l-4 4v-4H4z" {...line} />}
      {name === 'music' && (
        <>
          <Path d="M9 18V5l10-2v13" {...line} />
          <Circle cx={6.5} cy={18} r={2.5} {...solid} />
          <Circle cx={16.5} cy={16} r={2.5} {...solid} />
        </>
      )}
      {name === 'steps' && <Path d="M4 19h5v-5h5V9h5V4" {...line} />}
    </Svg>
  );
}

/** What is most worth reading now: a message, else the next turn, else nothing. */
export function banner(run: Run): { big: string; small: string | null; icon: IconName | null; message: boolean } | null {
  const message = run.spoken ?? run.notice;
  if (message) return { big: message, small: null, icon: null, message: true };
  if (run.direction) return { ...run.direction, icon: run.side ?? 'straight', message: false };
  if (run.headline !== 'Recording') return { big: run.headline, small: null, icon: null, message: true };
  return null;
}

/** The four small things during a run, in order of use. */
export function smallActions(run: Run): { label: string; icon: IconName; onPress: () => void }[] {
  return [
    run.song ? { label: 'Next', icon: 'next', onPress: run.nextSong } : { label: 'Music', icon: 'music', onPress: run.onMusic },
    ...(run.song ? [{ label: run.talking ? 'Music up' : 'Talk', icon: 'talk' as const, onPress: run.talk }] : []),
    { label: 'Map', icon: 'map', onPress: run.toggleMap },
  ];
}

/** Places to go before a run. */
export const places = (run: Run) => [
  { label: 'Runs', onPress: run.onRuns },
  { label: 'Goals', onPress: run.onGoals },
  { label: 'Settings', onPress: run.onSettings },
];
