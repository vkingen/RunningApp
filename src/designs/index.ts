import type { ComponentType } from 'react';
import type { Design } from '../theme';
import * as Amber from './Amber';
import * as Dial from './Dial';
import type { RunView } from './kit';
import * as Lilac from './Lilac';
import * as Mint from './Mint';
import * as Nightfall from './Nightfall';
import * as Plum from './Plum';

/** Each design draws the screen before a run and during it. Colours and fonts are in `src/theme.ts`. */
export const designs: Record<Exclude<Design, 'classic'>, { Ready: ComponentType<RunView>; Running: ComponentType<RunView> }> = {
  mint: Mint,
  amber: Amber,
  nightfall: Nightfall,
  plum: Plum,
  dial: Dial,
  lilac: Lilac,
};
