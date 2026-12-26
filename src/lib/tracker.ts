import { config } from '../config';
import type { GpsPoint, PathPoint, RunEvent } from './types';

const EARTH_M = 6371008.8;
const RAD = Math.PI / 180;

/** Position and speed along one axis, blended from noisy measurements (a Kalman filter). */
class Axis {
  p: number;
  v = 0;
  private pp: number;
  private pv = 0;
  private vv = 9;

  constructor(p: number, variance: number) {
    this.p = p;
    this.pp = variance;
  }

  predict(dt: number) {
    // How much a runner's speed can change: about 1 m/s per second.
    const q = 1;
    this.p += this.v * dt;
    this.pp += 2 * dt * this.pv + dt * dt * this.vv + (q * dt ** 4) / 4;
    this.pv += dt * this.vv + (q * dt ** 3) / 2;
    this.vv += q * dt * dt;
  }

  get variance() {
    return this.pp;
  }

  measurePosition(z: number, r: number) {
    const s = this.pp + r;
    const kp = this.pp / s;
    const kv = this.pv / s;
    const y = z - this.p;
    this.p += kp * y;
    this.v += kv * y;
    this.vv -= kv * this.pv;
    this.pv *= 1 - kp;
    this.pp *= 1 - kp;
  }

  measureSpeed(z: number, r: number) {
    const s = this.vv + r;
    const kp = this.pv / s;
    const kv = this.vv / s;
    const y = z - this.v;
    this.p += kp * y;
    this.v += kv * y;
    this.pp -= kp * this.pv;
    this.pv *= 1 - kv;
    this.vv *= 1 - kv;
  }
}

/**
 * Turns start/pause/resume events and raw GPS points into distance, time and pace.
 * It never reads the clock or the database, so a saved run can always be recalculated.
 */
export class RunTracker {
  distanceM = 0;
  pointCount = 0;
  /** Longest stretch without any GPS point while recording. Shows if the phone cut us off. */
  longestGapMs = 0;
  /** The measured route, used for the map, splits, pace chart and records. */
  path: PathPoint[] = [];

  private spans: { start: number; end: number | null }[] = [];
  private origin: { lat: number; lon: number } | null = null;
  private x: Axis | null = null;
  private y: Axis | null = null;
  private anchor: { x: number; y: number } | null = null;
  private lastT = 0;
  private lastRawT = 0;
  private lastSpan = -1;
  private misses = 0;
  private wasStill = false;
  private speeds: { t: number; v: number }[] = [];
  /** Auto-pause: since when we've been standing still, and the total of earlier stops. */
  private stillSince: number | null = null;
  private stoppedMs = 0;

  constructor(readonly autoPause = false) {}

  static rebuild(events: RunEvent[], points: GpsPoint[], autoPause = false) {
    const tracker = new RunTracker(autoPause);
    for (const e of events) tracker.addEvent(e);
    for (const p of points) tracker.addPoint(p);
    return tracker;
  }

  addEvent({ type, t }: RunEvent) {
    const open = this.spans[this.spans.length - 1];
    const isOpen = open !== undefined && open.end === null;
    if (type === 'start' || type === 'resume') {
      if (!isOpen) this.spans.push({ start: t, end: null });
    } else if (isOpen) {
      open.end = Math.max(t, open.start);
      this.speeds = [];
    }
  }

  /** Running time in milliseconds up to `now`, without pauses. */
  movingMs(now: number) {
    const between = this.spans.reduce((sum, s) => sum + Math.max(0, Math.min(s.end ?? now, now) - s.start), 0);
    return Math.max(0, between - this.stoppedMs - this.currentStop(now));
  }

  /** True while auto-pause has stopped the clock. */
  isAutoPaused(now: number) {
    return this.currentStop(now) > 0;
  }

  private currentStop(now: number) {
    if (!this.autoPause || this.stillSince === null) return 0;
    const until = Math.min(now, this.spans[this.lastSpan].end ?? now);
    const stopped = until - this.stillSince;
    return stopped >= config.autoPauseAfterS * 1000 ? stopped : 0;
  }

  private endStop(t: number) {
    this.stoppedMs += this.currentStop(t);
    this.stillSince = null;
  }

  /** Metres per second over the last few seconds, or null if unknown or standing still. */
  currentSpeed(now: number) {
    const recent = this.speeds.filter((s) => now - s.t <= config.paceWindowS * 1000);
    if (recent.length < 3) return null;
    const mean = recent.reduce((sum, s) => sum + s.v, 0) / recent.length;
    return mean < config.stillSpeed ? null : mean;
  }

  /** Longest gap including the time from the last point until `now` (or the end of the run). */
  gapUntil(now: number) {
    const last = this.spans[this.spans.length - 1];
    if (!last) return 0;
    const since = Math.max(last.start, this.lastRawT);
    return Math.max(this.longestGapMs, (last.end ?? now) - since);
  }

  addPoint(p: GpsPoint) {
    const span = this.spans.findIndex((s) => p.t >= s.start && (s.end === null || p.t <= s.end));
    if (span === -1 || p.t <= this.lastRawT) return;

    const since = Math.max(this.spans[span].start, this.lastRawT);
    this.longestGapMs = Math.max(this.longestGapMs, p.t - since);
    this.lastRawT = p.t;
    this.pointCount++;

    if (p.acc === null || p.acc > config.maxAccuracyM) return;

    this.origin ??= { lat: p.lat, lon: p.lon };
    const mx = (p.lon - this.origin.lon) * RAD * EARTH_M * Math.cos(this.origin.lat * RAD);
    const my = (p.lat - this.origin.lat) * RAD * EARTH_M;
    // `acc` is a radius; half its square is the variance along each axis.
    const variance = Math.max(p.acc, 3) ** 2 / 2;

    if (span !== this.lastSpan) {
      // First point after start or resume: begin here, never count what happened during a pause.
      if (this.lastSpan >= 0) this.endStop(p.t);
      this.lastSpan = span;
      this.restart(p, mx, my, variance);
      this.mark(p.t);
      return;
    }

    const dt = (p.t - this.lastT) / 1000;
    if (dt > config.gapS) {
      const from = this.anchor!;
      const gap = Math.hypot(mx - from.x, my - from.y);
      this.endStop(this.lastT);
      if (gap > p.acc && gap / dt <= config.maxSpeed) this.distanceM += gap;
      this.restart(p, mx, my, variance);
      this.mark(p.t);
      return;
    }

    const x = this.x!;
    const y = this.y!;
    x.predict(dt);
    y.predict(dt);
    this.lastT = p.t;

    const miss = Math.hypot(mx - x.p, my - y.p);
    if (miss > 10 + 3 * Math.sqrt(x.variance + y.variance + 2 * variance)) {
      // A jump. Skip it, but if the points keep insisting, accept the new place without counting it.
      if (++this.misses >= 5) this.restart(p, mx, my, variance);
      return;
    }
    this.misses = 0;

    x.measurePosition(mx, variance);
    y.measurePosition(my, variance);
    if (p.speed !== null && p.speed < config.stillSpeed) {
      x.measureSpeed(0, 0.1);
      y.measureSpeed(0, 0.1);
    } else if (p.speed !== null && p.heading !== null) {
      x.measureSpeed(p.speed * Math.sin(p.heading * RAD), 0.25);
      y.measureSpeed(p.speed * Math.cos(p.heading * RAD), 0.25);
    }

    const speed = p.speed ?? Math.hypot(x.v, y.v);
    this.speeds.push({ t: p.t, v: speed });
    if (this.speeds.length > 60) this.speeds.shift();

    if (speed < config.stillSpeed) this.stillSince ??= p.t;
    else if (speed > config.autoPauseResumeSpeed) this.endStop(p.t);

    const still = speed < config.stillSpeed;
    if (still) {
      // Keep the last bit before stopping, then let the position wander without counting it.
      if (!this.wasStill) this.step(x.p, y.p, 0);
    } else if (this.wasStill) {
      this.anchor = { x: x.p, y: y.p };
    } else {
      this.step(x.p, y.p, config.minStepM);
    }
    this.wasStill = still;
  }

  private step(x: number, y: number, min: number) {
    const from = this.anchor!;
    const d = Math.hypot(x - from.x, y - from.y);
    if (d < min) return;
    this.distanceM += d;
    this.anchor = { x, y };
    this.mark(this.lastT);
  }

  /** Adds the current anchor to the route. */
  private mark(t: number) {
    const { lat, lon } = this.origin!;
    this.path.push({
      t,
      moving: this.movingMs(t),
      d: this.distanceM,
      lat: lat + this.anchor!.y / (RAD * EARTH_M),
      lon: lon + this.anchor!.x / (RAD * EARTH_M * Math.cos(lat * RAD)),
      part: this.lastSpan,
    });
  }

  private restart(p: GpsPoint, x: number, y: number, variance: number) {
    this.x = new Axis(x, variance);
    this.y = new Axis(y, variance);
    this.anchor = { x, y };
    this.lastT = p.t;
    this.misses = 0;
    this.wasStill = false;
  }
}
