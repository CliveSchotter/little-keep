import type { RunRules } from '../data/miniGames';
import { EASIER_STEP, EASIEST } from '../data/miniGames';

export const LANES = 3;
/** After a bump the sled can't be hit again for a moment. */
export const SAFE_SECONDS = 1;

export type Thing = {
  id: number;
  kind: 'stump' | 'troll' | 'ice' | 'log';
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
  safeUntil: number;
  /** Things that were bumped or picked up, so they leave the path. */
  gone: number[];
  status: 'running' | 'won' | 'lost';
};

type Rand = () => number;
const mix = ([a, b]: [number, number], t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const BLOCKS = ['stump', 'troll', 'ice'] as const;

/** Distance covered after so many seconds, with the speed rising evenly. */
export function distAt({ speed, seconds }: RunRules, t: number): number {
  return speed[0] * t + ((speed[1] - speed[0]) * t * t) / (2 * seconds);
}

/** The same rules, a little slower for every run lost so far. */
export function easier(rules: RunRules, losses: number): RunRules {
  const share = Math.max(EASIEST, 1 - EASIER_STEP * losses);
  return { ...rules, speed: [rules.speed[0] * share, rules.speed[1] * share], gap: [rules.gap[0] / share, rules.gap[1] / share] };
}

/** Rows of things in the way. One free lane always leads on, never more than one step to the side at a time. */
export function makeCourse(rules: RunRules, rand: Rand = Math.random): Course {
  const things: Thing[] = [];
  let free = 1;
  let row = 0;
  const add = (kind: Thing['kind'], lane: number, at: number) => things.push({ id: things.length, kind, lane, at });
  for (let t = 1.8; t < rules.seconds - 1; t += mix(rules.gap, t / rules.seconds)) {
    const at = distAt(rules, t);
    const ways = [free - 1, free, free + 1].filter((l) => l >= 0 && l < LANES);
    const from = free;
    free = ways[Math.min(ways.length - 1, Math.floor(rand() * ways.length))];
    const others = [0, 1, 2].filter((l) => l !== free);
    const two = rand() < mix(rules.double, t / rules.seconds);
    // A single block stands in the lane that was free before, so standing still never works for long.
    const lanes = two ? others : [others.includes(from) ? from : others[Math.floor(rand() * others.length) % others.length]];
    for (const lane of lanes) add(BLOCKS[Math.floor(rand() * BLOCKS.length) % BLOCKS.length], lane, at);
    row += 1;
    if (row % rules.logEvery === 0) add('log', free, at);
  }
  return { rules, things, end: distAt(rules, rules.seconds) };
}

export function startRun(course: Course): Run {
  return { course, seconds: 0, dist: 0, lane: 1, logs: course.rules.logs, safeUntil: 0, gone: [], status: 'running' };
}

export function steer(run: Run, dir: -1 | 1): Run {
  if (run.status !== 'running') return run;
  return { ...run, lane: Math.min(LANES - 1, Math.max(0, run.lane + dir)) };
}

export function stepRun(run: Run, dt: number): Run {
  if (run.status !== 'running') return run;
  const { rules, things, end } = run.course;
  const seconds = run.seconds + dt;
  const dist = distAt(rules, seconds);
  let { logs, safeUntil, gone } = run;
  for (const thing of things) {
    if (thing.at <= run.dist || thing.at > dist || thing.lane !== run.lane) continue;
    if (thing.kind === 'log') {
      logs = Math.min(rules.logs, logs + 1);
      gone = [...gone, thing.id];
    } else if (seconds >= safeUntil) {
      logs -= 1;
      safeUntil = seconds + SAFE_SECONDS;
      gone = [...gone, thing.id];
    }
  }
  return { ...run, seconds, dist, logs, safeUntil, gone, status: logs <= 0 ? 'lost' : dist >= end ? 'won' : 'running' };
}
