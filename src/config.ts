/**
 * Everything you might want to tweak about how runs are measured.
 * Change a number, run `npm test`, and the simulated runs tell you if distance got worse.
 */
export const config = {
  /** Seconds between GPS points. 1 is most accurate, higher saves battery. */
  gpsIntervalS: 1,

  /** Ignore points the phone itself says are less accurate than this (metres). */
  maxAccuracyM: 30,
  /** Accuracy at or below this shows as "GPS ready" (metres). */
  goodAccuracyM: 15,

  /** Distance is added in steps of at least this size, which hides small GPS wobble (metres). */
  minStepM: 5,
  /** Slower than this counts as standing still (metres per second). */
  stillSpeed: 0.5,
  /** Faster than this can't be a runner, so the movement isn't counted (metres per second). */
  maxSpeed: 9,

  /** No points for this long counts as lost signal; the gap is bridged with a straight line (seconds). */
  gapS: 15,
  /** Current pace is averaged over this many seconds. */
  paceWindowS: 15,

  /** If the app was closed mid-run for longer than this, the run comes back paused (minutes). */
  maxAutoResumeMin: 10,
};
