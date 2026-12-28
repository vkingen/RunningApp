import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { config } from './config';
import { listRuns, stepGoal, weeklyGoalKm } from './db';
import { weeklyTotals } from './lib/analysis';
import { averageSpeed, formatDistance, formatDuration, formatPace } from './lib/format';
import { kilometres, metres } from './lib/navigator';
import { dayOf, formatSteps } from './lib/steps';
import { useListening } from './listening';
import { press } from './handsFree';
import { nextSong, useMusic } from './music';
import { clearRoute, goBackTo, resumeDirections, stopDirections, useNavigation } from './navigation';
import { Location, LocationAccuracy } from './platform/location';
import { cadence, finishRun, getRecorder, pauseRun, resumeRun, startGps, startRun, stopGps, useRecorder, type RecorderState } from './recorder';
import { refreshSteps, useSteps } from './steps';

export type RunLinks = {
  onRuns: () => void;
  onProgress: () => void;
  onGoals: () => void;
  onMusic: () => void;
  onRoute: () => void;
  onSteps: () => void;
  onNotes: () => void;
  onSettings: () => void;
  onSetup: () => void;
  onFinished: (runId: number) => void;
};

function gpsStatus({ lastPoint, lastPointAt }: RecorderState, now: number) {
  if (!lastPoint || now - lastPointAt > 10_000) return 'Looking for GPS…';
  const acc = lastPoint.acc ?? 999;
  if (acc <= config.goodAccuracyM) return 'GPS ready';
  return acc <= config.maxAccuracyM ? 'GPS is weak' : 'GPS is too weak to measure';
}

/** Everything the run screen shows and does. Each design draws it in its own way. */
export function useRun(links: RunLinks) {
  const recorder = useRecorder();
  const { status, tracker, notice } = recorder;
  const music = useMusic();
  const { plan, guidance, searching, stopped } = useNavigation();
  const voice = useListening();
  const steps = useSteps();
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [allowed, setAllowed] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [extra, setExtra] = useState(0);
  const [weekM, setWeekM] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  // Find satellites before the run starts, and look again after a visit to the phone's settings.
  useEffect(() => {
    const check = async () => {
      const p = await Location.getForegroundPermissions();
      const ok = p.granted && p.accuracy === LocationAccuracy.FULL;
      setAllowed(ok);
      if (ok) startGps();
    };
    check();
    refreshSteps();
    setWeekM(weeklyTotals(listRuns(), Date.now(), 1)[0].distanceM);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [status]);

  // Leaving this screen without a run going: turn GPS off to save battery.
  useEffect(
    () => () => {
      if (getRecorder().status === 'idle') stopGps();
    },
    [],
  );

  const paused = status === 'paused';
  const idle = status === 'idle';
  const time = tracker?.movingMs(now) ?? 0;
  const distance = tracker?.distanceM ?? 0;
  const gps = gpsStatus(recorder, now);
  const autoPaused = status === 'recording' && !!tracker?.isAutoPaused(now);
  const headline = !allowed
    ? 'Location is off for this app'
    : paused
      ? 'Paused'
      : idle || gps !== 'GPS ready'
        ? gps
        : autoPaused
          ? 'Paused while you stand still'
          : 'Recording';

  const perMinute = paused ? null : cadence(now);
  const stats = [
    { label: 'Pace', value: paused || autoPaused ? '–:––' : formatPace(tracker?.currentSpeed(now) ?? null) },
    { label: 'Average', value: formatPace(averageSpeed(distance, time)) },
    ...(perMinute !== null ? [{ label: 'Steps /min', value: String(perMinute) }] : []),
  ];

  const spoken =
    voice.status !== 'idle'
      ? voice.heard || (voice.command && voice.reply) || 'Listening… say “next song” or “how far”'
      : voice.reply && now - voice.repliedAt < 6000
        ? voice.reply
        : problem;

  const wayBack = async () => {
    const start = tracker?.path[0];
    if (!start || !recorder.lastPoint || finding) return;
    setFinding(true);
    setProblem(null);
    try {
      await goBackTo(recorder.lastPoint, start);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setFinding(false);
    }
  };

  const direction =
    !plan || !guidance || idle
      ? null
      : searching
        ? { big: 'Finding a new way…', small: 'Keep going, or turn back to the line on the map' }
        : guidance.state === 'toStart'
          ? { big: 'Go to the start of the route', small: `${metres(guidance.offM)} away` }
          : guidance.state === 'off'
            ? { big: 'Off the route', small: `The route is ${metres(guidance.offM)} away. See the map.` }
            : guidance.state === 'arrived'
              ? { big: 'You’re there', small: plan.name }
              : {
                  big: guidance.next ? guidance.next.text.replace(/\.$/, '') : 'Follow the route to the end',
                  small: `${guidance.next ? `In ${metres(guidance.next.inM)}. ` : ''}${metres(guidance.remainingM)} left`,
                };
  const upcoming = guidance?.state === 'on' && guidance.next ? guidance.next.text : '';

  const goalKm = weeklyGoalKm();
  const song = music.queue[music.index] ?? null;
  return {
    status, idle, paused, allowed, headline, gps, tracker, recorder, plan, direction, notice, spoken, showMap, finding, stats,
    /** Which way the next turn goes, for an arrow */
    side: /left/.test(upcoming.split(' onto ')[0]) ? ('left' as const) : /right/.test(upcoming.split(' onto ')[0]) ? ('right' as const) : null,
    distance: formatDistance(distance),
    kmPart: (distance % 1000) / 1000,
    time: formatDuration(time),
    /** The number beside the time. Tap it for the next one. */
    stat: stats[extra % stats.length],
    nextStat: () => setExtra(extra + 1),
    listening: voice.status !== 'idle',
    week: { km: (weekM / 1000).toFixed(1), goal: goalKm, part: Math.min(1, weekM / 1000 / goalKm) },
    steps: {
      on: steps.status === 'on',
      today: steps.status === 'on' ? formatSteps(steps.days.get(dayOf(now)) ?? 0) : null,
      part: Math.min(1, (steps.days.get(dayOf(now)) ?? 0) / stepGoal()),
    },
    route: plan ? { name: plan.name, km: kilometres(plan.lengthM) } : null,
    song,
    ...links,
    start: allowed ? startRun : links.onSetup,
    startLabel: allowed ? 'Start' : 'Set up',
    pause: pauseRun,
    resume: resumeRun,
    finish: () => {
      const id = finishRun();
      if (id !== null) links.onFinished(id);
    },
    speak: press,
    nextSong: () => void nextSong(),
    toggleMap: () => setShowMap(!showMap),
    wayBack,
    clearRoute,
    /** Directions were stopped during this run, and can go on */
    stopped: stopped !== null,
    stopDirections,
    resumeDirections: () => resumeDirections(recorder.lastPoint),
  };
}

export type Run = ReturnType<typeof useRun>;
