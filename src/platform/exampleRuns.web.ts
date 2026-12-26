import { simulate, type Leg } from '../../test/simulate';
import { restoreBackup } from '../db';

const DAY = 86_400_000;

/** PC version only: two months of pretend runs, so there is something to look at. */
export function addExampleRuns() {
  const runs = [1, 3, 6, 9, 10, 13, 17, 20, 24, 29, 31, 38, 45, 47].map((ago, i) => {
    const start = Math.round(Date.now() - ago * DAY - 3600e3 * (i % 5));
    const legs: Leg[] = [];
    for (let k = 0; k < 6 + ((i * 5) % 9); k++) {
      legs.push(
        { seconds: 150, speed: 2.7 + 0.35 * Math.sin(k * 1.3 + i), turn: 0.012 * ((k % 3) - 1) },
        { seconds: 4, speed: 2.6, turn: 0.35 },
        { seconds: 130, speed: 2.9 + 0.3 * Math.cos(k + i) },
      );
      if (k % 4 === 2) legs.push({ seconds: 25, speed: 0 });
    }
    const { points, end } = simulate(legs, { drift: 3, seed: i + 1 });
    const shift = start - points[0].t;
    return {
      startedAt: start,
      autoPause: 1,
      name: i === 0 ? 'Example: around town' : null,
      notes: i === 0 ? 'Cold but good.' : null,
      events: [['start', start], ['finish', end + shift]],
      points: points.map((p) => [p.t + shift, p.lat, p.lon, p.acc, p.alt, p.speed, p.heading]),
    };
  });
  return restoreBackup(JSON.stringify({ app: 'RunningApp', version: 1, runs })).added;
}
