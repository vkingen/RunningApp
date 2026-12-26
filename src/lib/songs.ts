export type Song = {
  uri: string;
  title: string;
  artist: string | null;
  /** Seconds, or null if unknown */
  duration: number | null;
};

/** "01 - Elder - Some_Song.mp3" becomes the song "Some Song" by "Elder". */
export function toSong(uri: string, filename: string, duration: number | null): Song {
  const name = filename
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/_/g, ' ')
    .replace(/^\d{1,3}(\s*[-.)]\s*|\s+)(?=\S)/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const at = name.indexOf(' - ');
  if (at > 0) return { uri, artist: name.slice(0, at).trim(), title: name.slice(at + 3).trim() || name, duration };
  return { uri, artist: null, title: name || filename, duration };
}

/** Leaves out ringtones, voice messages and other short sounds, and sorts the rest. */
export function onlySongs(songs: Song[]) {
  return songs
    .filter((s) => s.duration === null || s.duration >= 60)
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function search(songs: Song[], text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return songs.filter((s) => {
    const all = `${s.title} ${s.artist ?? ''}`.toLowerCase();
    return words.every((w) => all.includes(w));
  });
}

export function shuffled<T>(items: T[], random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
