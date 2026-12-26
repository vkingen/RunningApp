export type Song = {
  uri: string;
  title: string;
  artist: string | null;
  /** Seconds, or null if unknown */
  duration: number | null;
  /** Such as "Music/Running" */
  folder: string;
  /** File name, used to find a song again when its address changed */
  file: string;
};

/** "01 - Elder - Some_Song.mp3" becomes the song "Some Song" by "Elder". */
export function toSong(uri: string, filename: string, duration: number | null, folder = ''): Song {
  const place = { folder: folder.replace(/^\/+|\/+$/g, ''), file: filename };
  const name = filename
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/_/g, ' ')
    .replace(/^\d{1,3}(\s*[-.)]\s*|\s+)(?=\S)/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const at = name.indexOf(' - ');
  if (at > 0) return { uri, artist: name.slice(0, at).trim(), title: name.slice(at + 3).trim() || name, duration, ...place };
  return { uri, artist: null, title: name || filename, duration, ...place };
}

/** Uses the title and artist stored inside the file, when someone filled them in. */
export function withTags(song: Song, title: string | null, artist: string | null): Song {
  const known = artist && artist !== '<unknown>' ? artist : null;
  // Without tags Android repeats the file name as the title, and ours is tidier.
  return known && title ? { ...song, title, artist: known } : song;
}

export type Folder = { path: string; name: string; inside: string; songs: Song[] };

/**
 * All folders with music, each with the songs in its subfolders too. A folder that only holds one other
 * folder is left out, because it would be the same list twice.
 */
export function folders(songs: Song[]): Folder[] {
  const found = new Map<string, Song[]>();
  for (const song of songs) {
    const parts = song.folder.split('/').filter(Boolean);
    for (let i = 1; i <= parts.length; i++) {
      const path = parts.slice(0, i).join('/');
      found.set(path, [...(found.get(path) ?? []), song]);
    }
  }
  const paths = [...found.keys()];
  return paths
    .filter((p) => !paths.some((q) => q.startsWith(`${p}/`) && found.get(q)!.length === found.get(p)!.length))
    .sort((a, b) => a.localeCompare(b))
    .map((path) => {
      const cut = path.lastIndexOf('/');
      return { path, name: path.slice(cut + 1), inside: cut > 0 ? path.slice(0, cut) : '', songs: found.get(path)! };
    });
}

/** The same file on the phone. */
export const samePlace = (a: Song, b: Song) => a.file === b.file && a.folder === b.folder;

/** Adds songs that aren't in the list yet. */
export function addSongs(list: Song[], more: Song[]) {
  const have = new Set(list.map((s) => s.uri));
  return [...list, ...more.filter((s) => !have.has(s.uri) && have.add(s.uri))];
}

/**
 * Finds a playlist's songs among the music that is there now. A song can get a new address when it is moved
 * or the phone is reset, so after that its folder and file name count, and then only its file name.
 */
export function findAgain(list: Song[], library: Song[]) {
  const by = (key: (s: Song) => string) => new Map(library.map((s) => [key(s), s]));
  const uri = by((s) => s.uri);
  const place = by((s) => `${s.folder}/${s.file}`);
  const file = by((s) => s.file);
  return list.flatMap((s) => uri.get(s.uri) ?? place.get(`${s.folder}/${s.file}`) ?? file.get(s.file) ?? []);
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
    const all = `${s.title} ${s.artist ?? ''} ${s.folder}`.toLowerCase();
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
