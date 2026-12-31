import type { RunRules } from '../data/miniGames';
import { EASIER_STEP, EASIEST } from '../data/miniGames';
import { gotPart, type Got } from './tries';

export const LANES = 3;
/** After a bump the sled can't be hit again for a moment. */
export const SAFE_SECONDS = 1;

/** Pressed this shortly before landing, a jump starts on landing. */
export const JUMP_EARLY = 0.2;

export type Thing = {
  id: number;
  kind: 'rock' | 'pine' | 'troll' | 'ice' | 'trunk' | 'bar' | 'log' | 'gold';
  /** A bar lies across all lanes, and has the middle one here. */
  lane: number;
  /** How far from the start, in screens. */
  at: number;
};
export type Course = { rules: RunRules; things: Thing[]; end: number };
export type Run = {
  course: Course;
  seconds: number;
  dist: number;
  lane: number;
  logs: number;
  /** Golden logs picked up. They are extra wood after a win, and no help in the run. */
  golds: number;
  safeUntil: number;
  /** When the jump in progress, or the last one, started. */
  jumpedAt: number;
  /** Jump again on landing. */
  jumpNext: boolean;
  /** Things that were bumped or picked up, so they leave the path. */
  gone: number[];
  status: 'running' | 'won' | 'lost';
};

type Rand = () => number;
const mix = ([a, b]: [number, number], t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
/** To steer round, and to jump over. */
const TALL = ['rock', 'pine', 'troll'] as const;
const LOW = ['ice', 'trunk'] as const;
const isLow = (kind: Thing['kind']) => kind === 'bar' || kind === 'ice' || kind === 'trunk';

/** A golden log lies this many seconds past the thing that has to be jumped for it. */
const GOLD_PAST = 0.2;

/** Distance covered after so many seconds, with the speed rising evenly. */
export function distAt({ speed, seconds }: RunRules, t: number): number {
  return speed[0] * t + ((speed[1] - speed[0]) * t * t) / (2 * seconds);
}

/** The same rules, a little slower for every run lost so far. */
export function easier(rules: RunRules, losses: number): RunRules {
  const share = Math.max(EASIEST, 1 - EASIER_STEP * losses);
  return { ...rules, speed: [rules.speed[0] * share, rules.speed[1] * share], gap: [rules.gap[0] / share, rules.gap[1] / share] };
}

/**
 * Rows of things in the way. One lane always leads on, never more than one step to the side at a time.
 * Sometimes it has to be jumped along, and rows are further apart than a jump is long.
 */
export function makeCourse(rules: RunRules, rand: Rand = Math.random): Course {
  const things: Thing[] = [];
  const any = <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
  const add = (kind: Thing['kind'], lane: number, at: number) => things.push({ id: things.length, kind, lane, at });
  const rows: { t: number; free: number; /** Nothing at all lies in the free lane. */ clear: boolean }[] = [];
  let free = 1;
  let row = 0;
  for (let t = 2; t < rules.seconds - 1.2; t += mix(rules.gap, t / rules.seconds)) {
    const at = distAt(rules, t);
    const late = t / rules.seconds;
    row += 1;
    if (row > 2 && rand() < mix(rules.bar, late)) {
      add('bar', 1, at);
      rows.push({ t, free, clear: false });
      continue;
    }
    const from = free;
    free = any([free - 1, free, free + 1].filter((l) => l >= 0 && l < LANES));
    const others = [0, 1, 2].filter((l) => l !== free);
    // A single block stands in the lane that was free before, so standing still never works for long.
    const lanes = rand() < mix(rules.double, late) ? others : [others.includes(from) ? from : any(others)];
    for (const lane of lanes) add(any(TALL), lane, at);
    const low = row > 2 && rand() < mix(rules.low, late);
    if (low) add(any(LOW), free, at);
    if (row % rules.logEvery === 0 && !low) add('log', free, at);
    rows.push({ t, free, clear: !low && row % rules.logEvery !== 0 });
  }
  addGold(rules, rows, things, any, rand);
  return { rules, things, end: distAt(rules, rules.seconds) };
}

/**
 * Now and then a golden log lies in the lane beside the free one, just past something low. So it takes a jump to get,
 * while the free lane of that row is empty. The lane can be reached from the row before and left for the one after.
 */
function addGold(rules: RunRules, rows: { t: number; free: number; clear: boolean }[], things: Thing[], any: <T>(list: readonly T[]) => T, rand: Rand) {
  let last = 0;
  for (let i = 3; i < rows.length - 1; i++) {
    const { t, free, clear } = rows[i];
    const near = [free - 1, free + 1].filter((l) => l >= 0 && l < LANES && Math.abs(l - rows[i - 1].free) < 2 && Math.abs(l - rows[i + 1].free) < 2);
    if (!clear || !near.length || i - last < rules.goldEvery || rand() < 0.4) continue;
    last = i;
    const lane = any(near);
    const at = distAt(rules, t);
    const there = things.find((o) => o.at === at && o.lane === lane);
    if (there) there.kind = any(LOW);
    else things.push({ id: things.length, kind: any(LOW), lane, at });
    things.push({ id: things.length, kind: 'gold', lane, at: distAt(rules, t + GOLD_PAST) });
  }
}

export function startRun(course: Course): Run {
  return { course, seconds: 0, dist: 0, lane: 1, logs: course.rules.logs, golds: 0, safeUntil: 0, jumpedAt: -9, jumpNext: false, gone: [], status: 'running' };
}

export function steer(run: Run, dir: -1 | 1): Run {
  if (run.status !== 'running') return run;
  return { ...run, lane: Math.min(LANES - 1, Math.max(0, run.lane + dir)) };
}

/** How far through a jump the sled is, from 0 to 1, or null on the ground. */
export function jumpPart(run: Run): number | null {
  const part = (run.seconds - run.jumpedAt) / run.course.rules.jump;
  return part >= 0 && part < 1 ? part : null;
}

export function jump(run: Run): Run {
  if (run.status !== 'running') return run;
  const part = jumpPart(run);
  if (part === null) return { ...run, jumpedAt: run.seconds };
  return (1 - part) * run.course.rules.jump <= JUMP_EARLY ? { ...run, jumpNext: true } : run;
}

export function stepRun(run: Run, dt: number): Run {
  if (run.status !== 'running') return run;
  const { rules, things, end } = run.course;
  const seconds = run.seconds + dt;
  const dist = distAt(rules, seconds);
  let { logs, golds, safeUntil, gone, jumpedAt, jumpNext } = run;
  if (jumpNext && seconds >= jumpedAt + rules.jump) [jumpedAt, jumpNext] = [seconds, false];
  const flying = seconds < jumpedAt + rules.jump;
  for (const thing of things) {
    if (thing.at <= run.dist || thing.at > dist || (thing.lane !== run.lane && thing.kind !== 'bar') || (flying && isLow(thing.kind))) continue;
    if (thing.kind === 'gold') {
      golds += 1;
      gone = [...gone, thing.id];
    } else if (thing.kind === 'log') {
      logs = Math.min(rules.logs, logs + 1);
      gone = [...gone, thing.id];
    } else if (seconds >= safeUntil) {
      logs -= 1;
      safeUntil = seconds + SAFE_SECONDS;
      gone = [...gone, thing.id];
    }
  }
  return { ...run, seconds, dist, logs, golds, safeUntil, gone, jumpedAt, jumpNext, status: logs <= 0 ? 'lost' : dist >= end ? 'won' : 'running' };
}

/** How much of the road was behind the sled. */
export const runGot = (run: Run): Got => gotPart(run.dist, run.course.end);
