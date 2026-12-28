export function formatDistance(metres: number) {
  // Round down, so the app never claims a kilometre you haven't finished.
  return (Math.floor(metres / 10) / 100).toFixed(2);
}

export function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Minutes per kilometre from metres per second. */
export function formatPace(speed: number | null) {
  if (!speed || !Number.isFinite(speed)) return '–:––';
  const s = Math.round(1000 / speed);
  if (s >= 30 * 60) return '–:––';
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Kilometres per hour from metres per second. */
export function formatSpeed(speed: number | null) {
  return speed && Number.isFinite(speed) ? (speed * 3.6).toFixed(1) : '–';
}

export function averageSpeed(distanceM: number, movingMs: number) {
  return distanceM < 20 || movingMs <= 0 ? null : distanceM / (movingMs / 1000);
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(t: number) {
  const d = new Date(t);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${time}`;
}

/** What a run is called until you name it. */
export function defaultName(t: number) {
  const h = new Date(t).getHours();
  if (h >= 5 && h < 11) return 'Morning run';
  if (h >= 11 && h < 14) return 'Lunch run';
  if (h >= 14 && h < 18) return 'Afternoon run';
  return h >= 18 && h < 22 ? 'Evening run' : 'Night run';
}

export function formatShortDate(t: number) {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function monthName(t: number) {
  return MONTHS[new Date(t).getMonth()];
}

/** 2026-12-26-1036, for file names. */
export function fileStamp(t: number) {
  const d = new Date(t);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
}

export function recordName(metres: number) {
  return metres === 21097.5 ? 'Half marathon' : `${metres / 1000} km`;
}

/** "5 minutes 31 seconds", for the voice. */
export function spokenDuration(ms: number) {
  const s = Math.round(ms / 1000);
  const parts: [number, string][] = [
    [Math.floor(s / 3600), 'hour'],
    [Math.floor((s % 3600) / 60), 'minute'],
    [s % 60, 'second'],
  ];
  const said = parts.filter(([n]) => n > 0).map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`);
  return said.join(' ') || '0 seconds';
}
