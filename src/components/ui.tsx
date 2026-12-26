import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';

export function Page({ background = colors.chalk, children }: { background?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: background,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 16,
      }}
    >
      {children}
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** solid = main action, outline = second choice, text = quiet link */
  kind?: 'solid' | 'outline' | 'text';
  color?: string;
  textColor?: string;
  big?: boolean;
};

export function Button({
  label,
  onPress,
  kind = 'solid',
  color = colors.track,
  textColor = colors.white,
  big = false,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={kind === 'text' ? 8 : 0}
      style={({ pressed }) => [
        styles.button,
        big && styles.big,
        kind === 'solid' && { backgroundColor: color },
        kind === 'outline' && { borderWidth: 2, borderColor: color },
        kind === 'text' && styles.textButton,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Text style={[styles.label, big && styles.bigLabel, { color: kind === 'solid' ? textColor : color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Stat({ value, label, color, size = 56 }: { value: string; label: string; color: string; size?: number }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ alignItems: 'center', flex: 1 }}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: size, lineHeight: size * 1.05, color }}
      >
        {value}
      </Text>
      <Text style={{ fontFamily: fonts.text, fontSize: 16, color }}>{label}</Text>
    </View>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

/** A ruled-off part of a page with its own heading. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.number, fontSize: 48, color: colors.track },
  section: { borderTopWidth: 1.5, borderColor: colors.line, paddingVertical: 20, gap: 12 },
  sectionTitle: { fontFamily: fonts.textBold, fontSize: 20, color: colors.ink },
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 76, borderRadius: 38 },
  textButton: { minHeight: 48, paddingHorizontal: 12 },
  label: { fontFamily: fonts.textBold, fontSize: 18 },
  bigLabel: { fontSize: 24 },
});
