import type { HeroId } from '../data/types';
import type { BuildPlan } from './build';
import { nearHall, siteAt, type Spot } from './pads';
import type { RepairTarget } from './repair';
import { COURT_PADS, FLAG, PLOTS, WALL_EDGES, distPct } from './world';
import type { Town } from './town';

/** What the big button will do if it is pressed now. `idle` and `full` can't act, so the button stays dim. */
export type Action =
  | { kind: 'fight' }
  | { kind: 'build'; plan: BuildPlan }
  | { kind: 'spot' }
  | { kind: 'store'; at: Spot }
  | { kind: 'mine'; id: string }
  | { kind: 'chop'; id: string }
  | { kind: 'repair'; target: RepairTarget; at: Spot }
  | { kind: 'collect'; at: Spot }
  | { kind: 'meet'; who: HeroId; at: Spot }
  | { kind: 'quest'; at: Spot }
  | { kind: 'open'; at: Spot }
  /** A pile is full, and what is here would go on it. */
  | { kind: 'full' }
  | { kind: 'idle' };

export type Around = {
  hero: Spot;
  town: Town;
  trollInReach: boolean;
  /** The square under the hero's feet. */
  under: BuildPlan | undefined;
  /** On the square of the map's place, with something to put in. */
  onSpot?: boolean;
  /** Pieces on the hero's back, and which of the two piles is full. */
  carrying: number;
  fullWood: boolean;
  fullCoins: boolean;
  mineId?: string;
  treeId?: string;
  /** One the map's goal asks for. It goes first, and can be chopped with a full wood pile. */
  goalTreeId?: string;
  /** What needs mending. Leave empty when there is no wood to mend it with. */
  damaged: RepairTarget[];
  farmReady: boolean;
  waiting: HeroId[];
};

const TALK_REACH = 3.4;
const SITE_REACH = 5.4;
const WALL_REACH = 3;

/** The point of a wall side closest to the hero. */
function wallPoint(hero: Spot, { slots }: Town): Spot {
  let best: Spot = slots[0];
  for (const [a, b] of WALL_EDGES) {
    const A = slots[a];
    const B = slots[b];
    const p = { x: Math.max(A.x, Math.min(B.x, hero.x)), y: Math.max(A.y, Math.min(B.y, hero.y)) };
    if (distPct(hero.x, hero.y, p.x, p.y) < distPct(hero.x, hero.y, best.x, best.y)) best = p;
  }
  return best;
}

/** True when some of what is still missing can be paid right now. */
export function canPay(plan: BuildPlan): boolean {
  return plan.status === 'ready' || plan.cost.some((l) => l.paid < l.need && l.have > l.paid);
}

export function nextAction(a: Around): Action {
  const far = (p: Spot) => distPct(a.hero.x, a.hero.y, p.x, p.y);
  if (a.trollInReach) return { kind: 'fight' };
  if (a.under && canPay(a.under)) return { kind: 'build', plan: a.under };
  if (a.onSpot) return { kind: 'spot' };
  if (a.carrying > 0 && nearHall(a.hero)) return { kind: 'store', at: PLOTS.store };

  const near: { d: number; act: Action }[] = [];
  for (const target of a.damaged) {
    const at = target === 'wall' ? wallPoint(a.hero, a.town) : siteAt(target as BuildPlan['site'], a.town);
    if (far(at) <= (target === 'wall' ? WALL_REACH : SITE_REACH)) near.push({ d: far(at), act: { kind: 'repair', target, at } });
  }
  if (a.farmReady && far(PLOTS.farm) <= SITE_REACH) near.push({ d: far(PLOTS.farm), act: { kind: 'collect', at: PLOTS.farm } });
  for (const pad of COURT_PADS) {
    if (a.waiting.includes(pad.id) && far(pad) <= TALK_REACH) near.push({ d: far(pad), act: { kind: 'meet', who: pad.id, at: pad } });
  }
  if (far(FLAG) <= TALK_REACH) near.push({ d: far(FLAG), act: { kind: 'quest', at: FLAG } });
  near.sort((p, q) => p.d - q.d);
  if (near.length) return near[0].act;

  if (a.goalTreeId) return { kind: 'chop', id: a.goalTreeId };
  if (!a.fullCoins && a.mineId) return { kind: 'mine', id: a.mineId };
  if (!a.fullWood && a.treeId) return { kind: 'chop', id: a.treeId };
  if (nearHall(a.hero)) return { kind: 'open', at: PLOTS.store };
  if (a.mineId || a.treeId) return { kind: 'full' };
  return { kind: 'idle' };
}
