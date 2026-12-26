import type { ViewStyle } from 'react-native';
import type { Look } from '../theme';

/** What makes a design feel like itself on every page: how things stand out from the background. */

/** A calm block that holds things together, in the style of the design. */
export function panel(look: Look): ViewStyle {
  const { colors, design, extra } = look;
  switch (design) {
    case 'mint':
      return { backgroundColor: extra.a, borderRadius: 22, padding: 18 };
    case 'amber':
      return { backgroundColor: extra.a, borderRadius: 24, borderWidth: 1, borderColor: extra.b, padding: 18 };
    case 'nightfall':
      return { backgroundColor: 'rgba(27,30,39,0.55)', borderRadius: 28, padding: 20 };
    case 'plum':
      return { backgroundColor: extra.b, borderRadius: 22, padding: 18 };
    case 'lilac':
      return { backgroundColor: colors.field, borderRadius: 26, padding: 18 };
    default:
      return { borderTopWidth: 1.5, borderColor: design === 'dial' ? colors.ink : colors.line, paddingVertical: 20 };
  }
}

type Dressed = { box: ViewStyle; text: string };

const quiet = { mint: '#363C4A', amber: '#2D2D32', nightfall: '#1B1E27', plum: '#463D5B', lilac: '#C9C4D6' };

/** How a button looks. */
export function buttonLook(look: Look, kind: 'solid' | 'outline', color: string, onColor: string): Dressed {
  const { colors } = look;
  const custom = color !== colors.accent;
  switch (look.design) {
    case 'mint':
    case 'amber':
    case 'nightfall':
    case 'plum':
    case 'lilac':
      if (kind === 'solid') return { box: { backgroundColor: color }, text: onColor };
      return { box: { backgroundColor: quiet[look.design] }, text: custom ? color : colors.ink };
    default:
      return kind === 'solid' ? { box: { backgroundColor: color }, text: onColor } : { box: { borderWidth: 2, borderColor: color }, text: color };
  }
}

/** The part of a page around one subject. */
export function sectionLook(look: Look): ViewStyle {
  const lined = look.design === 'classic' || look.design === 'dial';
  return { ...panel(look), marginBottom: lined ? 0 : 12, gap: 12 };
}

/** One choice out of a row. */
export function choiceLook(look: Look, on: boolean): Dressed {
  const { colors, design } = look;
  if (on) return { box: { backgroundColor: colors.accent, borderColor: colors.accent }, text: colors.onAccent };
  if (design === 'classic' || design === 'dial') return { box: { borderColor: design === 'dial' ? colors.ink : colors.line }, text: colors.ink };
  return { box: { backgroundColor: quiet[design], borderColor: quiet[design] }, text: colors.ink };
}
