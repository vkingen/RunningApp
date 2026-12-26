export type GpsPoint = {
  /** Milliseconds since 1970 */
  t: number;
  lat: number;
  lon: number;
  /** Radius of uncertainty in metres */
  acc: number | null;
  alt: number | null;
  /** Metres per second, measured by the GPS chip */
  speed: number | null;
  /** Degrees clockwise from north */
  heading: number | null;
};

export type RunEventType = 'start' | 'pause' | 'resume' | 'finish';
export type RunEvent = { type: RunEventType; t: number };
