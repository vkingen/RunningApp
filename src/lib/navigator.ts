import { config } from '../config';
import { distance, lengths, nearest, type Place } from './geo';
import type { Plan, Turn } from './plan';

export type Guidance = {
  /** Before reaching the route, on it, away from it, or at its end */
  state: 'toStart' | 'on' | 'off' | 'arrived';
  /** Metres along the route */
  along: number;
  remainingM: number;
  /** Metres from the route */
  offM: number;
  next: { text: string; inM: number } | null;
  /** Something to say out loud now */
  say: string | null;
};

/**
 * Follows a runner along a plan. It only looks a little way ahead on the route, so a loop that crosses
 * or repeats itself (a figure eight, a drawing) doesn't make it jump to the wrong part.
 */
export class Navigator {
  readonly along: number[];
  private at = 0;
  private started = false;
  private offSince: number | null = null;
  private isOff = false;
  private said = new Set<Turn>();
  private arrived = false;
  guidance: Guidance;

  constructor(readonly plan: Plan, startAt = 0) {
    this.along = lengths(plan.line);
    this.at = startAt;
    this.started = startAt > 0;
    // Turns behind us have been taken.
    plan.turns.filter((t) => t.at < startAt).forEach((t) => this.said.add(t));
    this.guidance = this.report(this.started ? 'on' : 'toStart', 0, null);
  }

  /** How long the runner has been away from the route, in milliseconds. */
  offFor(t: number) {
    return this.offSince === null ? 0 : t - this.offSince;
  }

  update(p: Place & { t: number; acc: number | null; speed: number | null }): Guidance {
    if (this.arrived) return (this.guidance = { ...this.guidance, say: null });
    const { plan, along } = this;
    const near = config.onRouteM + Math.min(15, (p.acc ?? 0) / 2);

    if (!this.started) {
      const start = nearest(plan.line, along, p, 0, config.lookAheadM);
      if (start.off > near) {
        return (this.guidance = this.report('toStart', distance(p, plan.line[0]), null));
      }
      this.started = true;
      this.at = start.along;
      this.guidance = this.report('on', start.off, `Route started. ${kilometres(plan.lengthM - this.at)}.`);
      return this.guidance;
    }

    // A step back is allowed for GPS wobble. After leaving the route, look further ahead for where we return.
    const ahead = this.isOff ? Infinity : config.lookAheadM;
    let here = nearest(plan.line, along, p, this.at - 20, this.at + ahead);
    if (this.isOff && here.off <= near) {
      // Prefer the first place that is close, so crossing the line later on doesn't skip most of the route.
      const soon = nearest(plan.line, along, p, this.at - 20, this.at + 2 * config.lookAheadM);
      if (soon.off <= near) here = soon;
    }

    if (here.off > near) {
      this.offSince ??= p.t;
      const already = this.isOff;
      if (p.t - this.offSince >= config.offRouteAfterS * 1000) this.isOff = true;
      const say = this.isOff && !already ? `You’ve left the route. It’s ${metres(here.off)} away.` : null;
      return (this.guidance = this.report(this.isOff ? 'off' : 'on', here.off, say));
    }

    const back = this.isOff;
    this.isOff = false;
    this.offSince = null;
    // Turns that were skipped while away don't need saying any more.
    if (back) plan.turns.filter((t) => t.at < here.along).forEach((t) => this.said.add(t));
    this.at = Math.max(this.at, here.along);

    if (plan.lengthM - this.at < 20) {
      this.arrived = true;
      const say = plan.kind === 'to' ? 'You have arrived.' : 'That’s the whole route. Well run.';
      return (this.guidance = this.report('arrived', here.off, say));
    }

    // Speak early enough to react: about ten seconds before the turn.
    const early = Math.max(config.turnNoticeM, (p.speed ?? 0) * config.turnNoticeS);
    const turn = plan.turns.find((t) => !this.said.has(t) && t.at > this.at - 10);
    let say: string | null = back ? 'Back on the route.' : null;
    if (turn && turn.at - this.at <= early) {
      this.said.add(turn);
      const gap = turn.at - this.at;
      say = gap > 25 ? `In ${metres(gap)}, ${turn.text[0].toLowerCase()}${turn.text.slice(1)}` : turn.text;
    }
    return (this.guidance = this.report('on', here.off, say));
  }

  private report(state: Guidance['state'], offM: number, say: string | null): Guidance {
    const turn = this.plan.turns.find((t) => t.at > this.at - 5);
    return {
      state,
      along: this.at,
      remainingM: Math.max(0, this.plan.lengthM - this.at),
      offM,
      next: turn ? { text: turn.text, inM: Math.max(0, turn.at - this.at) } : null,
      say,
    };
  }
}

/** "40 metres", rounded so it is quick to hear. */
export function metres(m: number) {
  if (m >= 1000) return kilometres(m);
  const step = m < 100 ? 10 : 50;
  return `${Math.max(step, Math.round(m / step) * step)} metres`;
}

export const kilometres = (m: number) => `${(m / 1000).toFixed(1).replace('.0', '')} kilometres`;
