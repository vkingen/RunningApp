import { averageSpeed, formatPace, spokenDuration } from './lib/format';
import type { Command } from './lib/commands';
import { kilometres, metres } from './lib/navigator';
import { onlySongs, shuffled } from './lib/songs';
import { dayOf } from './lib/steps';
import { getMusic, nextSong, playSongs, previousSong, setTalking, stopMusic, togglePlay } from './music';
import { getNavigation, goBackTo } from './navigation';
import { loadSongs } from './platform/songs';
import { getRecorder, pauseRun, resumeRun, startRun } from './recorder';
import { getSteps, refreshSteps } from './steps';
import { speak } from './voice';

/** Carries out a voice command. Returns what to show; most answers are also spoken. */
export async function obey(command: Command): Promise<string> {
  const reply = await answer(command);
  // Music commands answer by themselves: you hear them happen.
  if (!QUIET.has(command) || reply.startsWith('No ')) speak(reply);
  return reply;
}

const QUIET = new Set<Command>(['playMusic', 'pauseMusic', 'stopMusic', 'nextSong', 'previousSong', 'talkOn', 'talkOff']);

const spokenPace = (speed: number | null) => {
  const [m, s] = formatPace(speed).split(':');
  return m === '–' ? null : `${m} ${s === '00' ? 'minutes' : s.replace(/^0/, 'oh ')} per kilometre`;
};

async function answer(command: Command): Promise<string> {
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
      const songs = onlySongs((await loadSongs(false)) ?? []);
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
    case 'whatSong': {
      const song = music.queue[music.index];
      return song ? `${song.title}${song.artist ? `, by ${song.artist}` : ''}.` : 'No music is playing.';
    }
    case 'talkOn':
      setTalking(true);
      return 'Music almost off.';
    case 'talkOff':
      setTalking(false);
      return 'Music back on.';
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
    case 'steps': {
      await refreshSteps();
      const today = getSteps().days.get(dayOf(now));
      return getSteps().status === 'on' ? `${today ?? 0} steps today.` : 'Steps aren’t turned on. Open Steps to start.';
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
    case 'help':
      return 'Try: next song, talk, how far, pace, next turn, or take me back.';
  }
}

const lower = (text: string) => text[0].toLowerCase() + text.slice(1);
