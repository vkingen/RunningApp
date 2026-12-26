import type { ReactNode } from 'react';

/** On the phone the app fills the screen. The PC version draws a phone and test controls around it. */
export function Frame({ children }: { children: ReactNode }) {
  return children;
}
