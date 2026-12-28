import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';

/** Where the sound of spoken notes is kept. Only this app can see it. */
export function recordingsFolder(): string | null {
  const folder = new Directory(Paths.document, 'notes');
  if (!folder.exists) folder.create({ intermediates: true });
  return folder.uri;
}

export function deleteRecordings(uris: string[]) {
  for (const uri of uris) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // Already gone
    }
  }
}

let player: AudioPlayer | null = null;

/** Plays them one after the other. `onEnd` also comes when it is stopped. */
export function playRecordings(uris: string[], onEnd: () => void) {
  stopRecordings();
  const mine = createAudioPlayer({ uri: uris[0] });
  player = mine;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };
  stop = end;
  mine.addListener('playbackStatusUpdate', (s) => {
    if (!s.didJustFinish || player !== mine) return;
    if (uris.length > 1) {
      // The next piece reports back through the same `onEnd`.
      stop = null;
      playRecordings(uris.slice(1), onEnd);
    } else stopRecordings();
  });
  mine.play();
}

let stop: (() => void) | null = null;
export function stopRecordings() {
  const [old, end] = [player, stop];
  player = null;
  stop = null;
  old?.remove();
  end?.();
}
