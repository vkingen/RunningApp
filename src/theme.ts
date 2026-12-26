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

export type Design = 'classic' | 'mint' | 'amber' | 'nightfall' | 'plum' | 'dial' | 'lilac';

const condensed = { number: 'BarlowCondensed_600SemiBold', text: 'Barlow_500Medium', textBold: 'Barlow_600SemiBold', scale: 1 };
const geometric = { number: 'Jost_400Regular', text: 'Jost_400Regular', textBold: 'Jost_500Medium', scale: 0.8 };
const modern = { number: 'Manrope_600SemiBold', text: 'Manrope_500Medium', textBold: 'Manrope_700Bold', scale: 0.72 };

const plain = { design: 'classic' as const, extra: { a: '', b: '', c: '', d: '' } };

export const looks: Look[] = [
  {
    id: 'mint',
    name: 'Mint',
    about: 'Your route draws itself. The main button sits in the corner.',
    dark: true,
    colors: {
      bg: '#20232C', ink: '#E8EEEC', soft: '#A3ABB6', line: '#3B414E',
      accent: '#5FE3C4', onAccent: '#13211E', field: '#2A2F3B', danger: '#FF9F96',
    },
    fonts: { number: 'Onest_600SemiBold', text: 'Onest_500Medium', textBold: 'Onest_600SemiBold', scale: 0.78 },
    dial: 'line',
    radius: 18,
    design: 'mint',
    // card, lighter card, street lines, spare
    extra: { a: '#2A2F3B', b: '#363C4A', c: '#323845', d: '#13211E' },
  },
  {
    id: 'amber',
    name: 'Amber',
    about: 'Two panels with the voice button where they meet.',
    dark: true,
    colors: {
      bg: '#171721', ink: '#F1EEE4', soft: '#A9A7B0', line: '#3A3A44',
      accent: '#FFC212', onAccent: '#1B1710', field: '#1F222B', danger: '#FF9F96',
    },
    fonts: { number: 'Gabarito_600SemiBold', text: 'Gabarito_400Regular', textBold: 'Gabarito_600SemiBold', scale: 0.84 },
    dial: 'bar',
    radius: 16,
    design: 'amber',
    // panel, raised part, edge, spare
    extra: { a: '#1F222B', b: '#2D2D32', c: '#40404A', d: '#1B1710' },
  },
  {
    id: 'nightfall',
    name: 'Nightfall',
    about: 'Night sky into warm sand, with thin numbers.',
    dark: true,
    colors: {
      bg: '#262A36', ink: '#F4E6D6', soft: '#C9BBAE', line: '#4A4D5C',
      accent: '#E6B78E', onAccent: '#2A211B', field: '#333746', danger: '#FFB0A3',
    },
    fonts: { number: 'Jost_300Light', text: 'Jost_400Regular', textBold: 'Jost_500Medium', scale: 0.86 },
    dial: 'line',
    radius: 40,
    design: 'nightfall',
    // dark pill, top, middle and bottom of the sky
    extra: { a: '#1B1E27', b: '#232734', c: '#57505A', d: '#D9A97C' },
  },
  {
    id: 'plum',
    name: 'Plum',
    about: 'One lavender card, and a list with the next step lit up.',
    dark: true,
    colors: {
      bg: '#2A2438', ink: '#EEEBF4', soft: '#BBB3CB', line: '#4C4363',
      accent: '#DBD8E3', onAccent: '#2A2438', field: '#352F44', danger: '#FFA9A9',
    },
    fonts: { number: 'FamiljenGrotesk_600SemiBold', text: 'FamiljenGrotesk_500Medium', textBold: 'FamiljenGrotesk_600SemiBold', scale: 0.84 },
    dial: 'bar',
    radius: 20,
    design: 'plum',
    // card, row, lit row, darker card
    extra: { a: '#DBD8E3', b: '#352F44', c: '#5C5470', d: '#221D2E' },
  },
  {
    id: 'dial',
    name: 'Dial',
    about: 'A big gauge on sand. Easy to read in the sun.',
    dark: false,
    colors: {
      bg: '#E0BF9F', ink: '#23262F', soft: '#574A40', line: '#C09F80',
      accent: '#23262F', onAccent: '#F3DEC8', field: '#EBD2B8', danger: '#8F1D14',
    },
    fonts: { number: 'Saira_400Regular', text: 'Saira_400Regular', textBold: 'Saira_500Medium', scale: 0.8 },
    dial: 'line',
    radius: 14,
    design: 'dial',
    // filled part, quiet ticks, needle, spare
    extra: { a: '#EBD2B8', b: '#B08F71', c: '#9A3B12', d: '#F3DEC8' },
  },
  {
    id: 'lilac',
    name: 'Lilac',
    about: 'Dark numbers on pale lilac, buttons in a dark sheet below.',
    dark: false,
    colors: {
      bg: '#DBD8E3', ink: '#2A2438', soft: '#575070', line: '#BFB9CE',
      accent: '#352F44', onAccent: '#EEEBF4', field: '#E9E7EF', danger: '#97203A',
    },
    fonts: { number: 'Manrope_700Bold', text: 'Manrope_500Medium', textBold: 'Manrope_700Bold', scale: 0.72 },
    dial: 'bar',
    radius: 24,
    design: 'lilac',
    // sheet, part of the sheet, light on the sheet, quiet on the sheet
    extra: { a: '#2A2438', b: '#3D3551', c: '#DBD8E3', d: '#B7AFC9' },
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
