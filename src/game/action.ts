import type { HeroId } from '../data/types';
import type { BuildPlan } from './build';
import { nearHall, siteAt, type Spot } from './pads';
import type { RepairTarget } from './repair';
import { distPct } from './world';
import { wallPoint } from './walls';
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
  /** The pack has no room for what is here. */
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
  /** Pieces on the hero's back, and whether it has no more room for wood or for coins. */
  carrying: number;
  fullWood: boolean;
  fullCoins: boolean;
  mineId?: string;
  treeId?: string;
  /** One the map's goal asks for. It goes first, and can be chopped with a pack full of wood. */
  goalTreeId?: string;
  /** What needs mending. Leave empty when there is no wood to mend it with. */
  damaged: RepairTarget[];
  farmReady: boolean;
  waiting: HeroId[];
};

const TALK_REACH = 3.4;
const SITE_REACH = 5.4;
const WALL_REACH = 3;

/** True when some of what is still missing can be paid right now. */
export function canPay(plan: BuildPlan): boolean {
  return plan.status === 'ready' || plan.cost.some((l) => l.paid < l.need && l.have > l.paid);
}

export function nextAction(a: Around): Action {
  const { plots, court, flag } = a.town;
  const far = (p: Spot) => distPct(a.hero.x, a.hero.y, p.x, p.y);
  if (a.trollInReach) return { kind: 'fight' };
  if (a.under && canPay(a.under)) return { kind: 'build', plan: a.under };
  if (a.onSpot) return { kind: 'spot' };
  if (a.carrying > 0 && nearHall(a.hero, a.town)) return { kind: 'store', at: plots.store };

  const near: { d: number; act: Action }[] = [];
  const mends = a.damaged
    .map((target) => ({ target, at: target === 'wall' ? wallPoint(a.town, a.hero) : siteAt(target as BuildPlan['site'], a.town) }))
    .filter(({ target, at }) => far(at) <= (target === 'wall' ? WALL_REACH : SITE_REACH));
  // The towers stand on the wall, so the wall is never farther away. At a broken tower, the tower is what is meant.
  const atTower = mends.some(({ target }) => target.startsWith('tower-'));
  for (const { target, at } of mends) {
    if (target === 'wall' && atTower) continue;
    near.push({ d: far(at), act: { kind: 'repair', target, at } });
  }
  if (a.farmReady && far(plots.farm) <= SITE_REACH) near.push({ d: far(plots.farm), act: { kind: 'collect', at: plots.farm } });
  for (const pad of court) {
    if (a.waiting.includes(pad.id) && far(pad) <= TALK_REACH) near.push({ d: far(pad), act: { kind: 'meet', who: pad.id, at: pad } });
  }
  if (far(flag) <= TALK_REACH) near.push({ d: far(flag), act: { kind: 'quest', at: flag } });
  near.sort((p, q) => p.d - q.d);
  if (near.length) return near[0].act;

  if (a.goalTreeId) return { kind: 'chop', id: a.goalTreeId };
  if (!a.fullCoins && a.mineId) return { kind: 'mine', id: a.mineId };
  if (!a.fullWood && a.treeId) return { kind: 'chop', id: a.treeId };
  if (nearHall(a.hero, a.town)) return { kind: 'open', at: plots.store };
  if (a.mineId || a.treeId) return { kind: 'full' };
  return { kind: 'idle' };
}
