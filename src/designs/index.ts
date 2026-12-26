import type { ComponentType } from 'react';
import type { Design } from '../theme';
import * as Bands from './Bands';
import * as Glass from './Glass';
import type { RunView } from './kit';
import * as Outline from './Outline';
import * as Soft from './Soft';
import * as Tiles from './Tiles';
import * as Words from './Words';

/** Each design draws the screen before a run and during it. Colours and fonts are in `src/theme.ts`. */
export const designs: Record<Exclude<Design, 'classic'>, { Ready: ComponentType<RunView>; Running: ComponentType<RunView> }> = {
  soft: Soft,
  tiles: Tiles,
  glass: Glass,
  words: Words,
  bands: Bands,
  outline: Outline,
};
