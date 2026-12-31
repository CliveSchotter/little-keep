import type { ThiefRules } from '../data/miniGames';
import type { Luck } from './luck';
import type { Got } from './tries';

type Rand = () => number;
/** Something that comes up out of a hole: a troll, a troll with a pot on its head who needs two taps, or a carrot to leave alone. */
export type Pop = { id: number; hole: number; kind: 'troll' | 'pot' | 'carrot'; at: number; up: number };
export type Raid = {
  rules: ThiefRules;
  pops: Pop[];
  seconds: number;
  straw: number;
  shooed: number;
  /** Pots knocked off. */
  bare: number[];
  /** What is finished, how, and when, so it can be drawn going down. */
  over: Record<number, { how: 'shooed' | 'stole' | 'squashed' | 'gone'; at: number }>;
  status: 'running' | 'won' | 'lost';
};

const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

/** The first one waits, so there is time to look. */
const FIRST = 1;

export function makeRaid(rules: ThiefRules, luck: Luck, losses: number, rand: Rand = Math.random): Raid {
  // Every lost try gives a bit more time for each troll, up to half as much again.
  const slow = 1 + Math.min(losses, 5) * 0.1;
  const pops: Pop[] = [];
  let trolls = 0;
  for (let t = FIRST; ; ) {
    const p = Math.min(1, t / rules.seconds);
    const up = lerp(rules.up, p) * slow;
    if (t + up > rules.seconds) break;
    const taken = pops.filter((o) => o.at + o.up + 0.35 > t).map((o) => o.hole);
    const free = Array.from({ length: rules.holes }, (_, i) => i).filter((i) => !taken.includes(i));
    if (free.length) {
      const carrot = trolls > 1 && rand() < lerp(rules.carrots, p);
      const pot = !carrot && rand() < lerp(rules.pots, p);
      trolls = carrot ? 0 : trolls + 1;
      pops.push({ id: pops.length, hole: free[Math.floor(rand() * free.length)], kind: carrot ? 'carrot' : pot ? 'pot' : 'troll', at: t, up: pot ? up * 1.35 : up });
    }
    t += lerp(rules.gap, p) * slow;
  }
  return { rules, pops, seconds: 0, straw: rules.straw + rules.luck[luck], shooed: 0, bare: [], over: {}, status: 'running' };
}

/** What is up in a hole and can still be tapped. */
export function upIn(raid: Raid, hole: number): Pop | undefined {
  return raid.pops.find((p) => p.hole === hole && !raid.over[p.id] && p.at <= raid.seconds && raid.seconds < p.at + p.up);
}

const lose = (raid: Raid): Raid => (raid.straw <= 0 ? { ...raid, status: 'lost' } : raid);

export function tapHole(raid: Raid, hole: number): Raid {
  const pop = raid.status === 'running' ? upIn(raid, hole) : undefined;
  if (!pop) return raid;
  const over = (how: 'shooed' | 'squashed') => ({ ...raid.over, [pop.id]: { how, at: raid.seconds } });
  if (pop.kind === 'carrot') return lose({ ...raid, over: over('squashed'), straw: raid.straw - 1 });
  if (pop.kind === 'pot' && !raid.bare.includes(pop.id)) return { ...raid, bare: [...raid.bare, pop.id] };
  return { ...raid, over: over('shooed'), shooed: raid.shooed + 1 };
}

export function stepRaid(raid: Raid, dt: number): Raid {
  if (raid.status !== 'running') return raid;
  const seconds = raid.seconds + dt;
  let { straw, over } = raid;
  for (const pop of raid.pops) {
    if (over[pop.id] || seconds < pop.at + pop.up) continue;
    over = { ...over, [pop.id]: { how: pop.kind === 'carrot' ? 'gone' : 'stole', at: seconds } };
    if (pop.kind !== 'carrot') straw -= 1;
  }
  return { ...raid, seconds, straw, over, status: straw <= 0 ? 'lost' : seconds >= raid.rules.seconds ? 'won' : 'running' };
}

/** Seconds the straw was kept safe, out of the whole night. */
export const raidGot = (raid: Raid): Got => ({ n: Math.floor(raid.seconds), of: raid.rules.seconds });
