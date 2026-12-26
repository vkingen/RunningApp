import { beforeEach, expect, it } from 'vitest';
import { onlySongs, search, shuffled, toSong } from '../src/lib/songs';
import { duck, getMusic, nextSong, playSongs, previousSong, setEar, setTalking, stopMusic, togglePlay } from '../src/music';
import { speak } from '../src/voice';

const { players } = (await import('expo-audio')) as any;
const speech = (await import('expo')) as any;
const songs = ['A', 'B', 'C'].map((t) => toSong(`file:${t}`, `${t}.mp3`, 200));

beforeEach(() => {
  stopMusic();
  players.length = 0;
});

it('reads title and artist from the file name', () => {
  expect(toSong('', '01 - Elder - Some_Song.mp3', null)).toMatchObject({ artist: 'Elder', title: 'Some Song' });
  expect(toSong('', '07 Harbour.flac', null)).toMatchObject({ artist: null, title: 'Harbour' });
  expect(toSong('', '99.mp3', null).title).toBe('99');
  expect(toSong('', 'Artist - Song - Remix.m4a', null)).toMatchObject({ artist: 'Artist', title: 'Song - Remix' });
});

it('leaves out short sounds and finds songs by any word', () => {
  const list = onlySongs([toSong('1', 'ringtone.mp3', 12), toSong('2', 'Zed - Night.mp3', 200), toSong('3', 'Abe - Day.mp3', null)]);
  expect(list.map((s) => s.title)).toEqual(['Day', 'Night']);
  expect(search(list, 'nig ZED')).toHaveLength(1);
  expect(search(list, '')).toHaveLength(2);
  expect(shuffled([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
});

it('starts with the chosen song and shows it on the lock screen', async () => {
  await playSongs(songs, 1);
  expect(getMusic().queue.map((s) => s.title)).toEqual(['B', 'C', 'A']);
  expect(getMusic().playing).toBe(true);
  expect(players[0].title).toBe('B');
  nextSong();
  expect(getMusic().index).toBe(1);
  expect(players[0].title).toBe('C');
  previousSong();
  expect(players[0].title).toBe('B');
  togglePlay();
  expect(getMusic().playing).toBe(false);
});

it('replaces the old player instead of playing two at once', async () => {
  await playSongs(songs);
  await playSongs(songs, 2);
  expect(players[0].destroyed).toBe(true);
  players[0].status({ playing: true, currentIndex: 9 });
  expect(getMusic().index).toBe(0);
});

it('turns down for the voice and up again after', async () => {
  await playSongs(songs);
  speak('1 kilometre');
  expect(players[0].volume).toBeLessThan(0.5);
  await speech.finishSpeaking();
  expect(players[0].volume).toBe(1);
  stopMusic();
  duck(true);
});

it('skips broken files, and stops when none can be played', async () => {
  await playSongs(songs);
  players[0].status({ error: { message: 'bad' } });
  expect(getMusic().index).toBe(1);
  players[0].status({ error: { message: 'bad' } });
  players[0].status({ error: { message: 'bad' } });
  expect(getMusic().queue).toHaveLength(0);
  expect(getMusic().error).toContain('can’t be played');
});

it('plays in one ear, voice included, and remembers it for the next songs', async () => {
  await playSongs(songs);
  setEar('left');
  expect(players[0].ear).toBe('left');
  speak('Turn left.');
  expect(speech.lastPan).toBe(-1);
  await speech.finishSpeaking();
  await playSongs(songs);
  expect(players[1].ear).toBe('left');
  setEar('both');
});

it('keeps the music down while talking, also after the voice has spoken', async () => {
  await playSongs(songs);
  setTalking(true);
  expect(players[0].volume).toBeLessThan(0.1);
  speak('1 kilometre');
  await speech.finishSpeaking();
  expect(players[0].volume).toBeLessThan(0.1);
  setTalking(false);
  expect(players[0].volume).toBe(1);
});
