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
};

const condensed = { number: 'BarlowCondensed_600SemiBold', text: 'Barlow_500Medium', textBold: 'Barlow_600SemiBold', scale: 1 };
const geometric = { number: 'Jost_400Regular', text: 'Jost_400Regular', textBold: 'Jost_500Medium', scale: 0.8 };
const modern = { number: 'Manrope_600SemiBold', text: 'Manrope_500Medium', textBold: 'Manrope_700Bold', scale: 0.72 };

export const looks: Look[] = [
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
  },
];

const LookContext = createContext<{ look: Look; choose: (id: string) => void }>({ look: looks[0], choose: () => {} });

export function LookProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState(() => getSetting('look'));
  const value = useMemo(
    () => ({
      look: looks.find((l) => l.id === id) ?? looks[0],
      choose: (next: string) => {
        setSetting('look', next);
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
