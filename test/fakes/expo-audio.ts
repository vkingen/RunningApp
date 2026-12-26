type Listener = (data: any) => void;
export const players: FakePlaylist[] = [];

export class FakePlaylist {
  volume = 1;
  ear = 'both';
  index = 0;
  playing = false;
  destroyed = false;
  title = '';
  listeners: Record<string, Listener> = {};
  constructor(public sources: { uri: string }[]) {}
  addListener(name: string, l: Listener) {
    this.listeners[name] = l;
  }
  status(extra: object = {}) {
    this.listeners.playlistStatusUpdate?.({ playing: this.playing, currentIndex: this.index, currentTime: 0, duration: 200, ...extra });
  }
  go(by: number) {
    this.index = (this.index + by + this.sources.length) % this.sources.length;
    this.listeners.trackChanged?.({ currentIndex: this.index });
  }
  remove(at: number) {
    this.sources = this.sources.filter((_, i) => i !== at);
    if (at < this.index) this.index--;
    this.index %= this.sources.length || 1;
  }
  next() {
    this.go(1);
  }
  previous() {
    this.go(-1);
  }
  setEar(ear: string) {
    this.ear = ear;
  }
  seekTo() {}
  play() {
    this.playing = true;
    this.status();
  }
  pause() {
    this.playing = false;
    this.status();
  }
  setActiveForLockScreen(_on: boolean, about: { title: string }) {
    this.title = about.title;
  }
  updateLockScreenMetadata(about: { title: string }) {
    this.title = about.title;
  }
  clearLockScreenControls() {
    this.title = '';
  }
  destroy() {
    this.destroyed = true;
  }
}

export const setAudioModeAsync = async () => {};
export function createAudioPlaylist({ sources }: { sources: { uri: string }[] }) {
  const player = new FakePlaylist(sources);
  players.push(player);
  return player;
}
