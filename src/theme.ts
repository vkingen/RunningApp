import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { getSetting, setSetting } from './db';

/**
 * The looks you can choose in Settings. To make your own, copy one of them, give it a new id and change
 * the values. It appears in Settings by itself.
 */
export type Look = {
  id: string;
  name: string;
  about: string;
  /** Dark looks use light status bar text and a dark map. */
  dark: boolean;
  colors: {
    bg: string;
    ink: string;
    /** Less important text */
    soft: string;
    line: string;
    /** Buttons, progress and the route. Also fills the screen while a run is paused. */
    accent: string;
    onAccent: string;
    field: string;
    danger: string;
  };
  fonts: { number: string; text: string; textBold: string; /** Evens out how wide each number font is */ scale: number };
  /** How the current kilometre is drawn around the distance. */
  dial: 'lanes' | 'line' | 'bar';
  /** Corner radius of buttons */
  radius: number;
  /** How the screens are laid out. `classic` is the simple one; the others are in `src/designs/`. */
  design: Design;
  /** Extra colours for the parts of a design */
  extra: { a: string; b: string; c: string; d: string };
};

export type Design = 'classic' | 'soft' | 'tiles' | 'glass' | 'words' | 'bands' | 'outline';

const condensed = { number: 'BarlowCondensed_600SemiBold', text: 'Barlow_500Medium', textBold: 'Barlow_600SemiBold', scale: 1 };
const geometric = { number: 'Jost_400Regular', text: 'Jost_400Regular', textBold: 'Jost_500Medium', scale: 0.8 };
const modern = { number: 'Manrope_600SemiBold', text: 'Manrope_500Medium', textBold: 'Manrope_700Bold', scale: 0.72 };

const plain = { design: 'classic' as const, extra: { a: '', b: '', c: '', d: '' } };

export const looks: Look[] = [
  {
    id: 'soft',
    name: 'Soft',
    about: 'Raised and pressed-in shapes in warm clay.',
    dark: false,
    colors: {
      bg: '#DCCBC0', ink: '#432D25', soft: '#6B5045', line: '#C4AFA2',
      accent: '#B83F18', onAccent: '#FFF1E8', field: '#E6D7CD', danger: '#9B1C1C',
    },
    fonts: { number: 'Gabarito_600SemiBold', text: 'Gabarito_400Regular', textBold: 'Gabarito_600SemiBold', scale: 0.84 },
    dial: 'line',
    radius: 32,
    design: 'soft',
    // light and dark edge, face of a raised shape, bottom of a pressed one
    extra: { a: '#F8EADF', b: '#B39F93', c: '#DFCEC3', d: '#D5C3B7' },
  },
  {
    id: 'tiles',
    name: 'Tiles',
    about: 'Everything is a block. Bigger is more important.',
    dark: false,
    colors: {
      bg: '#D3DAC6', ink: '#222B1C', soft: '#4F5B45', line: '#B9C4A8',
      accent: '#27331F', onAccent: '#E4E9D9', field: '#E4E9D9', danger: '#9B2318',
    },
    fonts: { number: 'Onest_600SemiBold', text: 'Onest_500Medium', textBold: 'Onest_600SemiBold', scale: 0.78 },
    dial: 'bar',
    radius: 24,
    design: 'tiles',
    // main button, second green, dark block, spare
    extra: { a: '#F0B63F', b: '#B7C4A2', c: '#27331F', d: '#E4E9D9' },
  },
  {
    id: 'glass',
    name: 'Glass',
    about: 'See-through panels over warm colour.',
    dark: true,
    colors: {
      bg: '#5A2438', ink: '#FFF1E0', soft: '#F0D3C4', line: '#8E5A63',
      accent: '#FFE9D0', onAccent: '#4B1D30', field: '#754050', danger: '#FFC1B5',
    },
    fonts: { number: 'FamiljenGrotesk_600SemiBold', text: 'FamiljenGrotesk_500Medium', textBold: 'FamiljenGrotesk_600SemiBold', scale: 0.84 },
    dial: 'line',
    radius: 40,
    design: 'glass',
    // three glows and the panel
    extra: { a: '#D9772C', b: '#B83556', c: '#35173A', d: 'rgba(255,233,208,0.16)' },
  },
  {
    id: 'words',
    name: 'Words',
    about: 'Hardly any boxes. The words are the buttons.',
    dark: false,
    colors: {
      bg: '#C9CBBB', ink: '#1C1D18', soft: '#4B4D42', line: '#A9AC9A',
      accent: '#B32A17', onAccent: '#F3F3E6', field: '#D8DACC', danger: '#B32A17',
    },
    fonts: { number: 'BricolageGrotesque_700Bold', text: 'BricolageGrotesque_500Medium', textBold: 'BricolageGrotesque_700Bold', scale: 0.8 },
    dial: 'bar',
    radius: 0,
    design: 'words',
    extra: { a: '', b: '', c: '', d: '' },
  },
  {
    id: 'bands',
    name: 'Bands',
    about: 'Full-width strips of colour that are easy to hit.',
    dark: false,
    colors: {
      bg: '#F3D27A', ink: '#3A1230', soft: '#6A3F55', line: '#D9B355',
      accent: '#3A1230', onAccent: '#F6C3CF', field: '#F9E3A8', danger: '#9B1C1C',
    },
    fonts: { number: 'Archivo_700Bold', text: 'Archivo_500Medium', textBold: 'Archivo_700Bold', scale: 0.78 },
    dial: 'bar',
    radius: 0,
    design: 'bands',
    // coral, pink, olive, deep yellow
    extra: { a: '#F27A5E', b: '#E8A9B8', c: '#9BA94A', d: '#E6B045' },
  },
  {
    id: 'outline',
    name: 'Outline',
    about: 'Thin lines on near-black.',
    dark: true,
    colors: {
      bg: '#171A15', ink: '#DFE3CF', soft: '#A5AA98', line: '#4B5045',
      accent: '#C9F04D', onAccent: '#171A15', field: '#20241D', danger: '#FF9C8F',
    },
    fonts: { number: 'Saira_300Light', text: 'Saira_400Regular', textBold: 'Saira_500Medium', scale: 0.84 },
    dial: 'line',
    radius: 40,
    design: 'outline',
    extra: { a: '', b: '', c: '', d: '' },
  },
  {
    id: 'fog',
    name: 'Fog',
    about: 'Pale grey-green and pine. Calm and light.',
    dark: false,
    colors: {
      bg: '#E8ECE9', ink: '#1D2B27', soft: '#56665F', line: '#CBD4CF',
      accent: '#1F5C4A', onAccent: '#F4F7F5', field: '#F6F8F6', danger: '#A32431',
    },
    fonts: geometric,
    dial: 'line',
    radius: 40,
    ...plain,
  },
  {
    id: 'mono',
    name: 'Mono',
    about: 'Black on white and nothing else.',
    dark: false,
    colors: {
      bg: '#FFFFFF', ink: '#000000', soft: '#666666', line: '#E2E2E2',
      accent: '#000000', onAccent: '#FFFFFF', field: '#F4F4F4', danger: '#B3202C',
    },
    fonts: modern,
    dial: 'bar',
    radius: 4,
    ...plain,
  },
  {
    id: 'asphalt',
    name: 'Asphalt',
    about: 'Dark grey with chalk lines, like a track at night.',
    dark: true,
    colors: {
      bg: '#17181A', ink: '#F2F2F0', soft: '#A3A6AA', line: '#303236',
      accent: '#D5DBE1', onAccent: '#17181A', field: '#232528', danger: '#FF8F8F',
    },
    fonts: condensed,
    dial: 'lanes',
    radius: 10,
    ...plain,
  },
  {
    id: 'dusk',
    name: 'Dusk',
    about: 'Deep plum with an apricot glow.',
    dark: true,
    colors: {
      bg: '#241A30', ink: '#F4EAF0', soft: '#B7A5BC', line: '#43354F',
      accent: '#FFB48A', onAccent: '#2A1B1B', field: '#31243F', danger: '#FF9C9C',
    },
    fonts: geometric,
    dial: 'line',
    radius: 40,
    ...plain,
  },
  {
    id: 'forest',
    name: 'Forest',
    about: 'Night green with bright moss.',
    dark: true,
    colors: {
      bg: '#12261E', ink: '#E9F1E6', soft: '#9DB3A4', line: '#2A4236',
      accent: '#BFE08F', onAccent: '#12261E', field: '#1B3329', danger: '#FF9C93',
    },
    fonts: condensed,
    dial: 'lanes',
    radius: 40,
    ...plain,
  },
  {
    id: 'rose',
    name: 'Rosé',
    about: 'Soft pink and burgundy.',
    dark: false,
    colors: {
      bg: '#F6E9E7', ink: '#3B1522', soft: '#7D5661', line: '#E4CCCB',
      accent: '#8A2344', onAccent: '#FFF6F5', field: '#FDF5F4', danger: '#A32431',
    },
    fonts: modern,
    dial: 'bar',
    radius: 16,
    ...plain,
  },
];

const LookContext = createContext<{ look: Look; choose: (id: string) => void }>({ look: looks[0], choose: () => {} });

export function LookProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState(() => getSetting('design'));
  const value = useMemo(
    () => ({
      look: looks.find((l) => l.id === id) ?? looks[0],
      choose: (next: string) => {
        setSetting('design', next);
        setId(next);
      },
    }),
    [id],
  );
  return createElement(LookContext.Provider, { value }, children);
}

export const useLook = () => useContext(LookContext).look;
export const useChooseLook = () => useContext(LookContext).choose;

type Styles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Styles that follow the chosen look. Use as `const useStyles = themed((look) => ({ … }))`. */
export function themed<T extends Styles<T>>(create: (look: Look) => T & Styles<T>) {
  const made = new Map<Look, T>();
  return () => {
    const look = useLook();
    let styles = made.get(look);
    if (!styles) {
      styles = StyleSheet.create(create(look)) as T;
      made.set(look, styles);
    }
    return styles;
  };
}
