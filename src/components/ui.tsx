import { useState, type ReactNode } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from '../designs/Backdrop';
import { buttonLook, choiceLook, sectionLook } from '../designs/surfaces';
import { isOn, setSetting, type Switch as Setting } from '../db';
import { themed, useLook } from '../theme';

/** `open` pages are mostly empty, so the background may show off a little. */
export function Page({ background, open = false, children }: { background?: string; open?: boolean; children: ReactNode }) {
  const { colors, design } = useLook();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: background ?? colors.bg,
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 16,
      }}
    >
      {design === 'nightfall' && <Backdrop calm={!open} />}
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
  /** For screen readers, when the label is only a symbol */
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  kind = 'solid',
  color: chosen,
  textColor: chosenText,
  big = false,
  accessibilityLabel,
}: ButtonProps) {
  const styles = useStyles();
  const look = useLook();
  const color = chosen ?? look.colors.accent;
  const dressed = kind === 'text' ? null : buttonLook(look, kind, color, chosenText ?? look.colors.onAccent);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={kind === 'text' ? 8 : 0}
      style={({ pressed }) => [
        styles.button,
        big && styles.big,
        dressed?.box,
        kind === 'text' && styles.textButton,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Text style={[styles.label, big && styles.bigLabel, { color: dressed ? dressed.text : color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Stat({ value, label, color, size = 56 }: { value: string; label: string; color: string; size?: number }) {
  const { fonts } = useLook();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ alignItems: 'center', flex: 1 }}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: fonts.number, fontVariant: ['tabular-nums'], fontSize: size * fonts.scale, lineHeight: size * 1.05, color }}
      >
        {value}
      </Text>
      <Text style={{ fontFamily: fonts.text, fontSize: 16, color }}>{label}</Text>
    </View>
  );
}

export function Title({ children }: { children: string }) {
  const styles = useStyles();
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

/** A ruled-off part of a page with its own heading. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** An on/off choice that is remembered. */
export function Toggle({ setting, label, about, onChange }: { setting: Setting; label: string; about?: string; onChange?: () => void }) {
  const styles = useStyles();
  const { colors } = useLook();
  const [on, setOn] = useState(() => isOn(setting));
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {about && <Text style={styles.toggleAbout}>{about}</Text>}
      </View>
      <Switch
        accessibilityLabel={label}
        value={on}
        onValueChange={(v) => {
          setOn(v);
          setSetting(setting, v ? '1' : '0');
          onChange?.();
        }}
        trackColor={{ true: colors.accent, false: colors.line }}
        thumbColor={colors.field}
        // The PC version has its own name for this.
        {...{ activeThumbColor: colors.field }}
      />
    </View>
  );
}

/** A row of choices where one is on. */
export function Choices<T extends string>({ value, options, onChoose }: {
  value: T | null;
  options: { id: T; name: string }[];
  onChoose: (id: T) => void;
}) {
  const styles = useStyles();
  const look = useLook();
  return (
    <View style={styles.choices}>
      {options.map(({ id, name }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityState={{ selected: id === value }}
          onPress={() => onChoose(id)}
          style={({ pressed }) => [styles.choice, choiceLook(look, id === value).box, pressed && { opacity: 0.6 }]}
        >
          <Text style={[styles.choiceText, { color: choiceLook(look, id === value).text }]}>{name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Minus, a value, plus. */
export function Stepper({ text, name, onChange }: { text: string; name: string; onChange: (by: 1 | -1) => void }) {
  const styles = useStyles();
  const button = (by: 1 | -1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${by > 0 ? 'More' : 'Less'}, ${name}`}
      onPress={() => onChange(by)}
      style={({ pressed }) => [styles.step, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.stepText}>{by > 0 ? '+' : '−'}</Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button(-1)}
      <Text style={styles.stepValue}>{text}</Text>
      {button(1)}
    </View>
  );
}

const useStyles = themed((look) => {
  const { colors, fonts, radius, design } = look;
  return {
  title: { fontFamily: fonts.number, fontSize: 48 * fonts.scale, color: colors.accent, marginBottom: design === 'classic' || design === 'dial' ? 0 : 12 },
  section: sectionLook(look),
  sectionTitle: { fontFamily: fonts.textBold, fontSize: 20, color: colors.ink },
  button: { minHeight: 56, borderRadius: radius, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 76, borderRadius: radius },
  textButton: { minHeight: 48, paddingHorizontal: 12 },
  label: { textAlign: 'center', fontFamily: fonts.textBold, fontSize: 18 },
  bigLabel: { fontSize: 24 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 4 },
  toggleLabel: { fontFamily: fonts.textBold, fontSize: 17, color: colors.ink },
  toggleAbout: { fontFamily: fonts.text, fontSize: 16, lineHeight: 23, color: colors.soft },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, borderRadius: Math.min(radius, 22), borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 14, justifyContent: 'center' },
  choiceText: { fontFamily: fonts.textBold, fontSize: 16, color: colors.ink },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.accent },
  stepText: { fontFamily: fonts.textBold, fontSize: 24, lineHeight: 28, color: colors.accent },
  stepValue: { fontFamily: fonts.textBold, fontSize: 20, color: colors.ink, minWidth: 90, textAlign: 'center', fontVariant: ['tabular-nums'] },
  };
});
