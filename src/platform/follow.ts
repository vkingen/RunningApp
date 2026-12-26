import type { Place } from '../lib/geo';

/** Only the PC version uses this, to let its pretend runner follow the planned route. */
export const followRoute = (_line: Place[] | null) => {};
