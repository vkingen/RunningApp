import { averageSpeed, formatPace, spokenDuration } from './lib/format';
import { getPlaylist, listPlaylists } from './db';
import { closest, markText, noteText, playlistName, type Command } from './lib/commands';
import { kilometres, metres } from './lib/navigator';
import { findAgain, shuffled } from './lib/songs';
import { getLibrary, loadLibrary } from './library';
import { getMusic, nextSong, playSongs, previousSong, setEar, stopMusic, togglePlay } from './music';
import { getNavigation, goBackTo, resumeDirections, stopDirections } from './navigation';
import { getRecorder, pauseRun, resumeRun, startRun } from './recorder';
import { keepNote } from './notes';
import { setAside } from './removed';
import { speak } from './voice';

/** Carries out a voice command. Most answers are also spoken; `said` is when that's done. */
export async function obey(command: Command, heard = ''): Promise<{ reply: string; said: Promise<void> }> {
  const reply = await answer(command, heard);
  // Music commands answer by themselves: you hear them happen.
  const quiet = QUIET.has(command) && !reply.startsWith('No ');
  return { reply, said: quiet ? Promise.resolve() : speak(reply) };
}

const library = async () => (await loadLibrary(false)) ?? getLibrary() ?? [];

const QUIET = new Set<Command>(['playMusic', 'pauseMusic', 'stopMusic', 'nextSong', 'previousSong', 'earLeft', 'earRight', 'earBoth', 'stopListening']);

const spokenPace = (speed: number | null) => {
  const [m, s] = formatPace(speed).split(':');
  return m === '–' ? null : `${m} ${s === '00' ? 'minutes' : s.replace(/^0/, 'oh ')} per kilometre`;
};

async function answer(command: Command, heard: string): Promise<string> {
  const music = getMusic();
  const { tracker, status, lastPoint } = getRecorder();
  const { guidance, plan } = getNavigation();
  const now = Date.now();
  const distance = tracker?.distanceM ?? 0;
  const time = tracker?.movingMs(now) ?? 0;
  const noRun = 'You’re not recording a run.';
  const distanceText = kilometres(Math.floor(distance / 10) * 10);

  switch (command) {
    case 'playMusic': {
      if (music.queue.length) {
        if (!music.playing) togglePlay();
        return 'Playing.';
      }
      const songs = await library();
      if (!songs.length) return 'No music found. Open Music once to allow it.';
      await playSongs(shuffled(songs));
      return 'Playing all your music.';
    }
    case 'pauseMusic':
      if (music.playing) togglePlay();
      return 'Music paused.';
    case 'stopMusic':
      stopMusic();
      return 'Music stopped.';
    case 'nextSong':
    case 'previousSong':
      if (!music.queue.length) return 'No music is playing.';
      (command === 'nextSong' ? nextSong : previousSong)();
      return getMusic().queue[getMusic().index]?.title ?? 'Done.';
    case 'removeSong': {
      const song = music.queue[music.index];
      if (!song) return 'No music is playing.';
      const list = music.from === null ? null : getPlaylist(music.from);
      setAside(song, list?.id ?? null);
      return list ? `Removed ${song.title} from ${list.name}.` : `${song.title} is on the list of removed songs.`;
    }
    case 'whatSong': {
      const song = music.queue[music.index];
      return song ? `${song.title}${song.artist ? `, by ${song.artist}` : ''}.` : 'No music is playing.';
    }
    case 'playlist': {
      const lists = listPlaylists();
      if (!lists.length) return 'No playlists yet. Make one under Music.';
      const wanted = playlistName(heard);
      const names = lists.slice(0, 5).map((p) => p.name).join(', ');
      if (!wanted) return `You have ${names}.`;
      const list = closest(wanted, lists);
      if (!list) return `No playlist sounds like ${wanted}. You have ${names}.`;
      const songs = findAgain(list.songs, await library());
      if (!songs.length) return `No songs found for ${list.name}.`;
      await playSongs(songs, 0, list.id);
      return `Playing ${list.name}.`;
    }
    case 'earLeft':
    case 'earRight':
    case 'earBoth':
      setEar(command === 'earLeft' ? 'left' : command === 'earRight' ? 'right' : 'both');
      return command === 'earLeft' ? 'Sound in your left ear.' : command === 'earRight' ? 'Sound in your right ear.' : 'Sound in both ears.';
    case 'stopListening':
      return 'Stopped listening.';
    case 'distance':
      return tracker ? `${distanceText}.` : noRun;
    case 'time':
      return tracker ? `${spokenDuration(time)}.` : noRun;
    case 'pace': {
      if (!tracker) return noRun;
      const current = spokenPace(tracker.currentSpeed(now));
      const average = spokenPace(averageSpeed(distance, time));
      return `${current ? `Now ${current}. ` : ''}${average ? `Average ${average}.` : 'It’s too early for an average.'}`;
    }
    case 'status': {
      if (!tracker) return noRun;
      const average = spokenPace(averageSpeed(distance, time));
      return `${distanceText} in ${spokenDuration(time)}.${average ? ` Average ${average}.` : ''}`;
    }
    case 'startRun':
      if (status !== 'idle') return 'You’re already recording.';
      await startRun();
      return getRecorder().status === 'recording' ? 'Run started.' : (getRecorder().notice ?? 'The run didn’t start.');
    case 'pauseRun':
      if (status !== 'recording') return noRun;
      pauseRun();
      return 'Run paused.';
    case 'resumeRun':
      if (status !== 'paused') return status === 'idle' ? noRun : 'You’re already recording.';
      await resumeRun();
      return 'Run resumed.';
    case 'nextTurn':
      if (!guidance) return 'You’re not following a route.';
      if (guidance.state === 'off') return `You’re off the route. It’s ${metres(guidance.offM)} away.`;
      return guidance.next ? `In ${metres(guidance.next.inM)}, ${lower(guidance.next.text)}` : 'No more turns.';
    case 'remaining':
      return guidance && plan ? `${metres(guidance.remainingM)} left.` : 'You’re not following a route.';
    case 'goBack': {
      const start = tracker?.path[0];
      if (!start || !lastPoint) return noRun;
      try {
        await goBackTo(lastPoint, start);
        return `Here’s the way back. ${metres(getNavigation().plan!.lengthM)}.`;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    }
    case 'stopDirections':
      if (!plan) return 'There are no directions to stop.';
      stopDirections();
      return 'Directions stopped.';
    case 'resumeDirections':
      if (plan) return 'Directions are already on.';
      if (!getNavigation().stopped) return 'There is no route to continue.';
      resumeDirections(lastPoint);
      return 'Directions are back on.';
    case 'note': {
      const text = noteText(heard);
      // Without words, `listening.ts` asks for them first.
      if (!text) return 'Nothing to write down.';
      keepNote('note', text);
      return readBack(text);
    }
    case 'mark': {
      if (!lastPoint) return 'Your position isn’t known yet.';
      const text = markText(heard);
      keepNote('mark', text);
      return text ? `Marked: ${text}.` : 'Marked.';
    }
  }
}

/** Hearing it back tells you whether it was understood. A long one would only be in the way. */
export const readBack = (text: string) => (text.split(' ').length <= 12 ? `Noted: ${text.replace(/[.!?]$/, '')}.` : 'Noted.');

const lower = (text: string) => text[0].toLowerCase() + text.slice(1);
