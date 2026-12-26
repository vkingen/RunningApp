import { config } from '../config';
import type { GpsPoint, RunEvent } from './types';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The run as a GPX file, with a new track segment after every pause. */
export function toGpx(name: string, events: RunEvent[], points: GpsPoint[]) {
  const spans: { start: number; end: number }[] = [];
  for (const e of events) {
    const open = spans[spans.length - 1];
    const isOpen = open?.end === Infinity;
    if (e.type === 'start' || e.type === 'resume') {
      if (!isOpen) spans.push({ start: e.t, end: Infinity });
    } else if (isOpen) open.end = e.t;
  }
  const segments = spans
    .map((s) => points.filter((p) => p.t >= s.start && p.t <= s.end && p.acc !== null && p.acc <= config.maxAccuracyM))
    .filter((s) => s.length > 0)
    .map(
      (s) =>
        '    <trkseg>\n' +
        s
          .map(
            (p) =>
              `      <trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">` +
              (p.alt === null ? '' : `<ele>${p.alt.toFixed(1)}</ele>`) +
              `<time>${new Date(p.t).toISOString()}</time></trkpt>\n`,
          )
          .join('') +
        '    </trkseg>\n',
    );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<gpx version="1.1" creator="Sanderling" xmlns="http://www.topografix.com/GPX/1/1">\n' +
    `  <trk>\n    <name>${escape(name)}</name>\n    <type>running</type>\n${segments.join('')}  </trk>\n</gpx>\n`
  );
}
