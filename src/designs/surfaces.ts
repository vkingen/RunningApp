import type { ViewStyle } from 'react-native';
import type { Look } from '../theme';

/** What makes a design feel like itself on every page: how things stand out from the background. */

/** Soft: a shape that stands out of the surface, like a real button. */
export const raised = ({ extra }: Look): ViewStyle => ({
  backgroundColor: extra.c,
  boxShadow: `6px 6px 14px ${extra.b}, -6px -6px 14px ${extra.a}`,
});
/** Soft: a shape pressed into the surface. */
export const pressedIn = ({ extra }: Look): ViewStyle => ({
  backgroundColor: extra.d,
  boxShadow: `inset 5px 5px 11px ${extra.b}, inset -5px -5px 11px ${extra.a}`,
});
/** Glass: a see-through panel. */
export const panel = ({ extra }: Look): ViewStyle => ({
  backgroundColor: extra.d, borderWidth: 1.5, borderColor: 'rgba(255,233,208,0.28)', borderRadius: 30, paddingHorizontal: 20, paddingVertical: 14,
});

type Dressed = { box: ViewStyle; text: string };

/** How a button looks. `main` is the one action a page is about. */
export function buttonLook(look: Look, kind: 'solid' | 'outline', main: boolean, color: string, onColor: string): Dressed {
  const { colors, extra } = look;
  const custom = color !== colors.accent;
  switch (look.design) {
    case 'soft':
      return { box: raised(look), text: kind === 'solid' ? color : custom ? color : colors.ink };
    case 'tiles':
      if (kind === 'outline') return { box: { backgroundColor: extra.b }, text: custom ? color : colors.ink };
      return main ? { box: { backgroundColor: extra.a }, text: colors.ink } : { box: { backgroundColor: color }, text: onColor };
    case 'glass':
      if (kind === 'outline') return { box: { backgroundColor: extra.d, borderWidth: 1.5, borderColor: 'rgba(255,233,208,0.4)' }, text: custom ? color : colors.ink };
      return { box: { backgroundColor: color }, text: onColor };
    case 'words':
      return { box: { borderBottomWidth: kind === 'solid' ? 4 : 2, borderColor: kind === 'solid' ? color : colors.ink }, text: kind === 'solid' ? color : custom ? color : colors.ink };
    case 'bands':
      if (kind === 'outline') return { box: { backgroundColor: extra.d }, text: custom ? color : colors.ink };
      return main ? { box: { backgroundColor: extra.a }, text: colors.ink } : { box: { backgroundColor: color }, text: onColor };
    case 'outline':
      return { box: { borderWidth: kind === 'solid' ? 2.5 : 1.5, borderColor: kind === 'solid' ? color : colors.ink }, text: kind === 'solid' ? color : custom ? color : colors.ink };
    default:
      return kind === 'solid' ? { box: { backgroundColor: color }, text: onColor } : { box: { borderWidth: 2, borderColor: color }, text: color };
  }
}

/** The part of a page around one subject. */
export function sectionLook(look: Look): ViewStyle {
  const { colors } = look;
  switch (look.design) {
    case 'tiles':
      return { backgroundColor: colors.field, borderRadius: 26, padding: 18, marginBottom: 10, gap: 12 };
    case 'glass':
      return { ...panel(look), paddingVertical: 18, marginBottom: 12, gap: 12 };
    case 'soft':
      return { paddingVertical: 16, gap: 14 };
    case 'words':
      return { paddingVertical: 20, gap: 10 };
    case 'bands':
      return { borderTopWidth: 4, borderColor: colors.accent, paddingVertical: 20, gap: 12 };
    case 'outline':
      return { borderTopWidth: 1, borderColor: colors.line, paddingVertical: 20, gap: 12 };
    default:
      return { borderTopWidth: 1.5, borderColor: colors.line, paddingVertical: 20, gap: 12 };
  }
}

/** One choice out of a row. */
export function choiceLook(look: Look, on: boolean): Dressed {
  const { colors, design } = look;
  if (design === 'soft') return { box: { ...(on ? pressedIn(look) : raised(look)), borderWidth: 0 }, text: on ? colors.accent : colors.ink };
  if (design === 'words') return { box: { borderWidth: 0, borderBottomWidth: on ? 3 : 0, borderColor: colors.accent, paddingHorizontal: 4, marginRight: 12 }, text: on ? colors.accent : colors.ink };
  if (design === 'outline') return { box: { borderColor: on ? colors.accent : colors.line }, text: on ? colors.accent : colors.ink };
  if (on) return { box: { backgroundColor: colors.accent, borderColor: colors.accent }, text: colors.onAccent };
  return { box: { borderColor: colors.line }, text: colors.ink };
}
