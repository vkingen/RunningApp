import { beforeEach, expect, it, vi } from 'vitest';

const files = vi.hoisted(() => ({ list: [] as any[] }));
vi.mock('../src/library', () => ({ getLibrary: () => files.list, loadLibrary: async () => files.list }));

const song = (title: string, folder = 'Music') => ({ uri: `${folder}/${title}`, title, artist: null, duration: 200, folder, file: `${title}.mp3` });

beforeEach(() => {
  delete (globalThis as any).disk;
  vi.resetModules();
  files.list = [song('A'), song('B'), song('C')];
});

async function open() {
  const db = await import('../src/db');
  const removed = await import('../src/removed');
  const music = await import('../src/music');
  const { hands } = await import('expo' as any);
  const { players } = await import('expo-audio' as any);
  const id = db.createPlaylist('Friday', [song('A'), song('B'), song('C')]);
  return { db, removed, music, hands, players, id };
}
const titles = (list: any[]) => list.map((s) => (s.song ?? s).title);

it('remembers a removed song, and takes it out of what is playing', async () => {
  const { db, removed, music, players, id } = await open();
  await music.playSongs(db.getPlaylist(id)!.songs, 1, id);
  removed.setAside(song('B'), id);
  expect(titles(db.getPlaylist(id)!.songs)).toEqual(['A', 'C']);
  expect(titles(removed.getRemoved())).toEqual(['B']);
  expect(titles(music.getMusic().queue)).toEqual(['C', 'A']);
  expect(players[players.length - 1].title).toBe('C');
  removed.putBack(removed.getRemoved());
  expect(titles(db.getPlaylist(id)!.songs)).toEqual(['A', 'C', 'B']);
  expect(removed.getRemoved()).toEqual([]);
});

it('deletes only after Android says yes, and only that exact file', async () => {
  const { db, removed, hands, id } = await open();
  const other = db.createPlaylist('Other', [song('B'), song('C')]);
  removed.setAside(song('B'), id);
  hands.deletable = false;
  expect(await removed.deleteFromPhone(removed.getRemoved())).toEqual({ deleted: 0, missing: 0 });
  expect(titles(removed.getRemoved())).toEqual(['B']);
  hands.deletable = true;
  expect(await removed.deleteFromPhone(removed.getRemoved())).toEqual({ deleted: 1, missing: 0 });
  expect(removed.getRemoved()).toEqual([]);
  expect(titles(db.getPlaylist(other)!.songs)).toEqual(['C']);

  // The same file name in another folder is another file.
  removed.setAside(song('A'), id);
  files.list = [song('A', 'Downloads')];
  expect(await removed.deleteFromPhone(removed.getRemoved())).toEqual({ deleted: 0, missing: 1 });
});

it('keeps the list in a backup', async () => {
  const { db, removed, id } = await open();
  removed.setAside(song('C'), id);
  const text = db.createBackup();
  delete (globalThis as any).disk;
  vi.resetModules();
  const fresh = await import('../src/db');
  fresh.restoreBackup(text);
  expect(titles((await import('../src/removed')).getRemoved())).toEqual(['C']);
});

it('removes the playing song by voice, with or without a playlist', async () => {
  const { db, removed, music, id } = await open();
  const { obey } = await import('../src/commands');
  expect((await obey('removeSong')).reply).toBe('No music is playing.');
  await music.playSongs(db.getPlaylist(id)!.songs, 0, id);
  expect((await obey('removeSong')).reply).toBe('Removed A from Friday.');
  expect(titles(db.getPlaylist(id)!.songs)).toEqual(['B', 'C']);
  expect(music.getMusic().queue[music.getMusic().index].title).toBe('B');
  await music.playSongs(files.list, 2);
  expect((await obey('removeSong')).reply).toBe('C is on the list of removed songs.');
  expect(titles(db.getPlaylist(id)!.songs)).toEqual(['B', 'C']);
  expect(titles(removed.getRemoved())).toEqual(['C', 'A']);
  removed.putBack(removed.getRemoved());
  expect(titles(db.getPlaylist(id)!.songs)).toEqual(['B', 'C', 'A']);
});
