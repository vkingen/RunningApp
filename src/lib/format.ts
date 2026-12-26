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
