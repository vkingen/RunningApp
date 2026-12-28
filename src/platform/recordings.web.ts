/** PC version only: the browser doesn't hand over the sound, so notes only have words. */
export const recordingsFolder = (): string | null => null;
export function deleteRecordings(_uris: string[]) {}
export function playRecordings(_uris: string[], onEnd: () => void) {
  onEnd();
}
export function stopRecordings() {}
