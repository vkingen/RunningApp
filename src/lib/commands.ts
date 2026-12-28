/** What you can say. Pure text in, command out, so it can be tested without a microphone. */
export type Command =
  | 'playMusic' | 'pauseMusic' | 'stopMusic' | 'nextSong' | 'previousSong' | 'whatSong' | 'removeSong'
  | 'distance' | 'pace' | 'time' | 'status'
  | 'startRun' | 'pauseRun' | 'resumeRun'
  | 'nextTurn' | 'remaining' | 'goBack' | 'stopDirections' | 'resumeDirections'
  | 'note' | 'mark'
  | 'earLeft' | 'earRight' | 'earBoth' | 'playlist' | 'stopListening';

type Rule = { id: Command; group: string; say: string; does: string; /** All words in one of these groups must be heard */ words: string[] };

/** How people and the recogniser say directions */
const WAY = 'directions|direction|navigation|route|guidance|guiding';

/**
 * The order matters: the first match wins, so "stop directions" has to come before "stop".
 * Each entry in `words` is one way to say it; every word in it must be there. `a|b` means either.
 */
export const commands: Rule[] = [
  { id: 'stopListening', group: 'Listening', say: 'Stop listening', does: 'Ends it at once. It also ends by itself after 8 quiet seconds', words: ['stop|end|quit|finish listening|listen', 'thats all|it'] },
  { id: 'note', group: 'Notes', say: 'Take a note', does: 'Says “go ahead” and writes down what you say, until you’re quiet for 4 seconds. Or say it in one go: “take a note, buy new laces”', words: [] },
  { id: 'mark', group: 'Notes', say: 'Mark this', does: 'Saves where you are. You can add what it is: “mark this water tap”', words: [] },
  { id: 'stopDirections', group: 'Route', say: 'Stop directions', does: 'Stops telling you the way', words: [`stop|end|quit|cancel|pause|mute ${WAY}`, `${WAY} off`] },
  { id: 'resumeDirections', group: 'Route', say: 'Continue directions', does: 'Goes on with the route from where you are', words: [`continue|resume|start|restart ${WAY}`, `${WAY} on`] },
  { id: 'earLeft', group: 'Music', say: 'Left ear', does: 'Plays everything in your left ear', words: ['left ear|year|ears|side'] },
  { id: 'earRight', group: 'Music', say: 'Right ear', does: 'Plays everything in your right ear', words: ['right|write ear|year|ears|side'] },
  { id: 'earBoth', group: 'Music', say: 'Both ears', does: 'Plays in both ears again', words: ['both|two ears|ear|years|sides'] },
  { id: 'removeSong', group: 'Music', say: 'Remove this song', does: 'Takes it out of the playlist, keeps it under Removed songs and plays the next one. The file stays on your phone', words: ['remove|delete song|track|this', 'take song|track|this out|off'] },
  { id: 'nextSong', group: 'Music', say: 'Next song', does: 'Skips to the next song', words: ['next|skip song|track|music', 'skip'] },
  { id: 'previousSong', group: 'Music', say: 'Previous song', does: 'Goes back a song', words: ['previous|last|back song|track'] },
  { id: 'playlist', group: 'Music', say: 'Playlist “name”', does: 'Plays that playlist. Say only “playlist” to hear which ones you have', words: ['playlist|playlists'] },
  { id: 'whatSong', group: 'Music', say: 'What song is this', does: 'Says the title and artist', words: ['what|which|whats song|playing'] },
  { id: 'pauseMusic', group: 'Music', say: 'Pause music', does: 'Pauses the song', words: ['pause|hold music|song|track'] },
  { id: 'stopMusic', group: 'Music', say: 'Stop music', does: 'Stops the music', words: ['stop|end|off music|song|track|playing'] },
  { id: 'playMusic', group: 'Music', say: 'Play music', does: 'Goes on with the song, or shuffles all your music', words: ['play|start|resume music|song|songs', 'play'] },
  { id: 'nextTurn', group: 'Route', say: 'Next turn', does: 'Repeats the next direction', words: ['next|repeat turn|direction|directions', 'where go|now|turn|next'] },
  { id: 'goBack', group: 'Route', say: 'Take me back', does: 'Finds the way back to where you started', words: ['take|bring|guide back|home|start', 'go home|back', 'route home|back'] },
  { id: 'remaining', group: 'Route', say: 'How far is left', does: 'Says how much of the route is left', words: ['far|much|distance left|remaining|go'] },
  { id: 'distance', group: 'Your run', say: 'How far', does: 'Says your distance', words: ['how far', 'distance', 'kilometers|kilometres|kilometer|kilometre'] },
  { id: 'pace', group: 'Your run', say: 'Pace', does: 'Says your pace now and your average', words: ['pace|speed|pays|paste', 'how fast'] },
  { id: 'pauseRun', group: 'Your run', say: 'Pause run', does: 'Pauses the recording', words: ['pause|stop|hold run|running|recording', 'pause'] },
  { id: 'resumeRun', group: 'Your run', say: 'Continue', does: 'Goes on after a pause', words: ['resume|continue'] },
  { id: 'startRun', group: 'Your run', say: 'Start run', does: 'Starts recording', words: ['start|begin run|running|recording'] },
  { id: 'time', group: 'Your run', say: 'Time', does: 'Says how long you’ve been running', words: ['time', 'how long'] },
  { id: 'status', group: 'Your run', say: 'Status', does: 'Says distance, time and pace', words: ['status|summary|update', 'how doing'] },
];

const clean = (text: string) => text.toLowerCase().replace(/['’]/g, '').replace(/[^a-zæøå0-9]+/g, ' ').trim().split(' ');

const NOTE = /^\W*(?:please |can you |okay |ok )?(?:(?:take|make|add|save|write|record|leave|start|create|new|voice|a|an|another|down|quick) )*(?:notes?|memo|reminder)\b(?: to self\b)?/i;
const MARK = /^\W*(?:please |okay |ok )?(?:mark|marked)\b(?: (?:this|that|it|here|the|spot|place|point|location|as|a|an))*\b/i;
const after = (text: string, start: RegExp) => {
  const rest = text.replace(start, '').replace(/^[\s,.:;–-]+/, '').replace(/^(?:that|saying|about) /i, '').trim();
  return rest && rest[0].toUpperCase() + rest.slice(1);
};
/** "Take a note, buy new laces" gives "Buy new laces". Empty when you still have to say it. */
export const noteText = (text: string) => after(text, NOTE);
/** "Mark this water tap" gives "Water tap". */
export const markText = (text: string) => after(text, MARK);

/** "Play the playlist Friday run please" gives "friday run". */
export function playlistName(text: string) {
  const words = clean(text).join(' ');
  return (words.match(/\bplay ?lists?\b(?: called| named)? ?(.*)$/)?.[1] ?? '').replace(/ please$/, '').trim();
}

/** The playlist that sounds most like what was heard, or null. Speech recognition rarely gets a name exactly right. */
export function closest<T extends { name: string }>(heard: string, lists: T[]): T | null {
  const plain = (text: string) => clean(text).join('').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a');
  const wanted = plain(heard);
  if (!wanted) return null;
  let best: T | null = null;
  let most = 0.5;
  for (const list of lists) {
    const name = plain(list.name);
    if (!name) continue;
    const inside = Math.min(name.length, wanted.length) > 2 && (name.includes(wanted) || wanted.includes(name)) ? 0.85 : 0;
    const same = Math.max(inside, 1 - changes(name, wanted) / Math.max(name.length, wanted.length));
    if (same > most) {
      most = same;
      best = list;
    }
  }
  return best;
}

/** How many letters to add, remove or swap to get from one word to the other. */
function changes(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let k = 1; k <= b.length; k++) next.push(Math.min(row[k] + 1, next[k - 1] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}

/** The command in one sentence, or null. */
export function understand(text: string): Command | null {
  const heard = new Set(clean(text));
  // What comes after these can be anything, even "stop music".
  if (NOTE.test(text)) return 'note';
  if (MARK.test(text)) return 'mark';
  const fits = (way: string) => way.split(' ').every((slot) => slot.split('|').some((word) => heard.has(word)));
  // A playlist can be called anything, even "Stop running".
  if (heard.has('playlist') || heard.has('playlists') || /\bplay list/i.test(text)) return 'playlist';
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
export const hints = commands.map((c) => c.say.replace(/ “.*/, ''));
