import { expect, it } from 'vitest';
import { closest, commands, markText, noteText, playlistName, understand, understandAny } from '../src/lib/commands';
import { cadenceNow, countSteps, formatSteps, lastDays, perDay, stepStreak, type StepSample } from '../src/lib/steps';

it('understands every example it shows', () => {
  for (const c of commands) expect([c.say, understand(c.say)]).toEqual([c.say, c.id]);
});

it('understands other ways of saying things', () => {
  const say = {
    'stop the music': 'stopMusic', 'play some music please': 'playMusic', 'skip this song': 'nextSong', 'delete this song': 'removeSong', 'Copper is on the list of removed songs': null, 'remove the track please': 'removeSong', 'take this song out': 'removeSong', 'next': null,
    'how far have I run': 'distance', 'how many kilometers': 'distance', 'how far is left': 'remaining',
    'what is my pace': 'pace', 'how fast am I going': 'pace', 'how long have I been running': 'time',
    'pause the run': 'pauseRun', 'pause': 'pauseRun', 'pause the song': 'pauseMusic', 'stop': null, 'stop talking': null, 'talk': null,
    'take me home': 'goBack', 'where do I go now': 'nextTurn', "what's playing": 'whatSong', 'start running': 'startRun',
    'how many steps today': null, 'stop the directions': 'stopDirections', 'continue directions': 'resumeDirections', 'resume the route': 'resumeDirections', 'continue': 'resumeRun', 'next direction': 'nextTurn',
    'take a note stop the music': 'note', 'mark this next song bench': 'mark', 'Mark.': 'mark', 'make a new note': 'note', 'the weather is nice': null, '': null,
    'right year': 'earRight', 'both ears please': 'earBoth', 'stop listening now': 'stopListening', 'play my playlist Stop running': 'playlist',
  };
  for (const [text, id] of Object.entries(say)) expect([text, understand(text)]).toEqual([text, id]);
});

it('takes the words of a note or a mark out of the sentence', () => {
  expect(noteText('Take a note')).toBe('');
  expect(noteText('take a note, buy new laces.')).toBe('Buy new laces.');
  expect(noteText('make a note that Anna called')).toBe('Anna called');
  expect(noteText('Note to self: stretch more')).toBe('Stretch more');
  expect(markText('mark this')).toBe('');
  expect(markText('Mark this spot as icy corner')).toBe('Icy corner');
  expect(markText('mark water tap')).toBe('Water tap');
});

it('finds a playlist by name', () => {
  const lists = ['Friday run', 'Løbetur', 'Slow'].map((name) => ({ name }));
  expect(playlistName('Play the playlist Friday run please')).toBe('friday run');
  expect(playlistName('playlist')).toBe('');
  expect(closest('friday fun', lists)?.name).toBe('Friday run');
  expect(closest('lobetur', lists)?.name).toBe('Løbetur');
  expect(closest('banana', lists)).toBeNull();
});

it('uses a later guess when the first makes no sense', () => {
  expect(understandAny(['necks thong', 'next song'])).toEqual({ command: 'nextSong', heard: 'next song' });
  expect(understandAny(['banana'])).toBeNull();
});

it('counts only steps taken while recording, also after a phone restart', () => {
  const samples: StepSample[] = [[0, 5000], [10_000, 5030], [20_000, 5060], [30_000, 5100], [40_000, 12], [50_000, 42]];
  expect(countSteps(samples, () => true)).toBe(130);
  expect(countSteps(samples, (t) => t !== 30_000)).toBe(90);
  expect(countSteps([], () => true)).toBe(0);
  expect(cadenceNow([[0, 0], [5000, 14], [10_000, 28]], 10_000)).toBe(168);
  expect(cadenceNow([[0, 0], [10_000, 28]], 60_000)).toBeNull();
});

it('adds hours to days and finds streaks', () => {
  const noon = new Date(2026, 11, 26, 12).getTime();
  const hour = 3600_000;
  const days = perDay([[noon - 24 * hour, 5000], [noon - 23 * hour, 4000], [noon, 100], [noon - 48 * hour, 8000]]);
  expect(days.get('2026-12-25')).toBe(9000);
  const list = lastDays(days, noon, 5);
  expect(list.map((d) => d.steps)).toEqual([null, null, 8000, 9000, 100]);
  expect(stepStreak(list, 8000)).toBe(2);
  expect(stepStreak(list, 50)).toBe(3);
  expect(formatSteps(12345)).toBe('12\u202f345');
});
