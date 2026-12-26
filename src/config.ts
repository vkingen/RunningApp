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

  /** Auto-pause: standing still for this long stops the clock (seconds). */
  autoPauseAfterS: 4,
  /** Auto-pause: moving faster than this starts the clock again (metres per second). */
  autoPauseResumeSpeed: 0.8,

  /** If the app was closed mid-run for longer than this, the run comes back paused (minutes). */
  maxAutoResumeMin: 10,

  /** Navigation: this close to the line counts as on the route (metres). */
  onRouteM: 25,
  /** Navigation: how far ahead on the route to look for you (metres). */
  lookAheadM: 200,
  /** Navigation: away from the route this long before the voice says so (seconds). */
  offRouteAfterS: 5,
  /** Navigation: on the way to a destination, find a new way after this long off the route (seconds). */
  newWayAfterS: 15,
  /** Navigation: a turn is spoken this many seconds or metres before it, whichever is earlier. */
  turnNoticeS: 12,
  turnNoticeM: 30,

  /** Free route service run by FOSSGIS. Fine for personal use and testing, not for a published app. */
  routeService: 'https://valhalla1.openstreetmap.de/route',
  /** The streets, for loops and drawings. The same free tiles as the map. */
  streetTiles: 'https://tiles.openfreemap.org/planet',
  /** Free address search from Komoot, and OpenStreetMap's own for when that is down. The same applies. */
  searchService: 'https://photon.komoot.io/api/',
  searchBackup: 'https://nominatim.openstreetmap.org/search',
  /** The free services want to know which app is asking. */
  appName: 'RunningApp/0.9 (personal project; github.com/vkingen/RunningApp)',

  /** Daily step goal until you choose your own. */
  defaultStepGoal: 8000,

  /** How loud the music stays while the app listens or speaks until you choose, and while Talk is on (0 to 1). */
  musicUnderVoice: 0.2,
  musicWhileTalking: 0.05,

  /** Distances that count as personal records (metres). */
  recordDistances: [1000, 5000, 10000, 21097.5],
  /** Weekly goal until you choose your own (kilometres). */
  defaultWeeklyGoalKm: 10,
  /** Runs per week until you choose your own */
  defaultWeeklyRuns: 2,

  /** Free maps from OpenFreeMap. Others to try: bright, liberty, fiord. */
  mapStyle: 'https://tiles.openfreemap.org/styles/positron',
  mapStyleDark: 'https://tiles.openfreemap.org/styles/dark',
};
