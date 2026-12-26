/** What you can say. Pure text in, command out, so it can be tested without a microphone. */
export type Command =
  | 'playMusic' | 'pauseMusic' | 'stopMusic' | 'nextSong' | 'previousSong' | 'whatSong'
  | 'talkOn' | 'talkOff'
  | 'distance' | 'pace' | 'time' | 'status' | 'steps'
  | 'startRun' | 'pauseRun' | 'resumeRun'
  | 'nextTurn' | 'remaining' | 'goBack' | 'help';

type Rule = { id: Command; group: string; say: string; does: string; /** All words in one of these groups must be heard */ words: string[] };

/**
 * The order matters: the first match wins, so "stop talking" has to come before "stop".
 * Each entry in `words` is one way to say it; every word in it must be there. `a|b` means either.
 */
export const commands: Rule[] = [
  { id: 'talkOff', group: 'Music', say: 'Stop talking', does: 'Brings the music back up', words: ['stop|end|finish|done talk|talking', 'talk off'] },
  { id: 'talkOn', group: 'Music', say: 'Talk', does: 'Turns the music almost off so you can talk', words: ['talk', 'quiet', 'talking'] },
  { id: 'nextSong', group: 'Music', say: 'Next song', does: 'Skips to the next song', words: ['next|skip song|track|music', 'skip'] },
  { id: 'previousSong', group: 'Music', say: 'Previous song', does: 'Goes back a song', words: ['previous|last|back song|track'] },
  { id: 'whatSong', group: 'Music', say: 'What song is this', does: 'Says the title and artist', words: ['what|which|whats song|playing'] },
  { id: 'pauseMusic', group: 'Music', say: 'Pause music', does: 'Pauses the song', words: ['pause|hold music|song|track'] },
  { id: 'stopMusic', group: 'Music', say: 'Stop music', does: 'Stops the music', words: ['stop|end|off music|song|track|playing'] },
  { id: 'playMusic', group: 'Music', say: 'Play music', does: 'Goes on with the song, or shuffles all your music', words: ['play|start|resume music|song|songs', 'play'] },
  { id: 'nextTurn', group: 'Route', say: 'Next turn', does: 'Repeats the next direction', words: ['next|repeat turn|direction|directions', 'where go|now|turn|next'] },
  { id: 'goBack', group: 'Route', say: 'Take me back', does: 'Finds the way back to where you started', words: ['take|bring|guide back|home|start', 'go home|back', 'route home|back'] },
  { id: 'remaining', group: 'Route', say: 'How far is left', does: 'Says how much of the route is left', words: ['far|much|distance left|remaining|go'] },
  { id: 'distance', group: 'Your run', say: 'How far', does: 'Says your distance', words: ['how far', 'distance', 'kilometers|kilometres|kilometer|kilometre'] },
  { id: 'pace', group: 'Your run', say: 'Pace', does: 'Says your pace now and your average', words: ['pace|speed|pays|paste', 'how fast'] },
  { id: 'steps', group: 'Your run', say: 'How many steps', does: 'Says today’s steps', words: ['steps|step'] },
  { id: 'pauseRun', group: 'Your run', say: 'Pause run', does: 'Pauses the recording', words: ['pause|stop|hold run|running|recording', 'pause'] },
  { id: 'resumeRun', group: 'Your run', say: 'Continue', does: 'Goes on after a pause', words: ['resume|continue'] },
  { id: 'startRun', group: 'Your run', say: 'Start run', does: 'Starts recording', words: ['start|begin run|running|recording'] },
  { id: 'time', group: 'Your run', say: 'Time', does: 'Says how long you’ve been running', words: ['time', 'how long'] },
  { id: 'status', group: 'Your run', say: 'Status', does: 'Says distance, time and pace', words: ['status|summary|update', 'how doing'] },
  { id: 'help', group: 'Your run', say: 'What can I say', does: 'Names a few commands', words: ['help', 'what can say', 'commands'] },
];

const clean = (text: string) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-zæøå0-9]+/g, ' ').trim().split(' ');

/** The command in one sentence, or null. */
export function understand(text: string): Command | null {
  const heard = new Set(clean(text));
  const fits = (way: string) => way.split(' ').every((slot) => slot.split('|').some((word) => heard.has(word)));
  return commands.find((c) => c.words.some(fits))?.id ?? null;
}

/** Speech recognition gives several guesses, best first. Takes the first guess that means something. */
export function understandAny(guesses: string[]): { command: Command; heard: string } | null {
  for (const heard of guesses) {
    const command = understand(heard);
    if (command) return { command, heard };
  }
  return null;
}

/** Words worth listening for, given to the phone as a hint. */
export const hints = commands.map((c) => c.say);
