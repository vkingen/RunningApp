/**
 * Heavy work in small slices. A function that says `yield` now and then can be run in one go by the tests,
 * and in between drawing the screen by the app, so nothing freezes.
 */
export type Slices<T> = Generator<void, T, void>;

export function atOnce<T>(work: Slices<T>): T {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value as T;
  }
}

export async function smoothly<T>(work: Slices<T>, wanted: () => boolean = () => true): Promise<T> {
  let since = performance.now();
  for (;;) {
    const { done, value } = work.next();
    if (done) return value as T;
    if (performance.now() - since > 30) {
      await new Promise((r) => setTimeout(r, 0));
      if (!wanted()) throw new Error('Cancelled');
      since = performance.now();
    }
  }
}
