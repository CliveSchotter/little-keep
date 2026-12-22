import { currentLevel } from './progress';
import type { SpotDef } from '../data/campaign';
import type { Resources } from '../data/types';
import type { CostLine } from './build';
import { onPad, type Spot } from './pads';
import { PLOT_SIZE } from './world';

export type SpotFund = { food: number; wood: number; coins: number };

export type SpotSnap = {
  levelsSeen: number;
  spotStage: number;
  spotFund: SpotFund;
  resources: Resources;
  carryingWood: number;
  carryingCoins: number;
};

const KINDS = ['food', 'wood', 'coins'] as const;

export function emptySpotFund(): SpotFund {
  return { food: 0, wood: 0, coins: 0 };
}

/** The place this map is about, if it has one. */
export function spotOf(s: { levelsSeen: number }): SpotDef | undefined {
  return currentLevel(s).map.spot;
}

/** A square with nothing in the way is open from the start. */
export function firstStage(spot: SpotDef | undefined): number {
  return spot?.cost && !spot.guards && !spot.cover ? 1 : 0;
}

/** What the open square still needs, or nothing when there is no square to pay into now. */
export function spotCost(s: SpotSnap): CostLine[] {
  const spot = spotOf(s);
  if (!spot?.cost || !spot.pad || s.spotStage !== 1) return [];
  const back = { food: 0, wood: s.carryingWood, coins: s.carryingCoins };
  return KINDS.filter((kind) => spot.cost?.[kind]).map((kind) => {
    const need = spot.cost?.[kind] ?? 0;
    const inside = s.spotFund[kind];
    return { kind, need, paid: Math.min(need, inside), have: inside + s.resources[kind] + back[kind] };
  });
}

/** Something that is still missing can be paid right now. */
export function canPaySpot(cost: CostLine[]): boolean {
  return cost.some((l) => l.paid < l.need && l.have > l.paid);
}

export function spotReady(cost: CostLine[]): boolean {
  return cost.length > 0 && cost.every((l) => l.have >= l.need);
}

export function onSpotPad(hero: Spot, spot: SpotDef | undefined): boolean {
  return Boolean(spot?.pad) && onPad(hero, { ...spot!.pad!, size: PLOT_SIZE });
}
