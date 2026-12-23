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

/** How much of a spot's square picture lies above its x/y. */
export const SPOT_RISE = 0.62;

/**
 * Where a spot meets the ground, below its x/y, in widths of its picture: a hero with their feet past this line stands in front of it.
 * `dx` is how far the hero is to its side, in the same widths.
 */
export function spotBase(id: SpotDef['id'], done: boolean, dx: number): number {
  switch (id) {
    // Flat, so you walk over it. Only from behind its two back edges, which run down to the sides, does it hide you.
    case 'patch':
      return -0.37 + 0.52 * Math.min(0.5, Math.abs(dx));
    // An empty lot until the tower stands.
    case 'far-tower':
      return done ? 0 : -0.3;
    // Asleep the ogre lies further back than sitting up.
    case 'bumble':
      return done ? 0.13 : 0.02;
    case 'kitten':
      return 0;
  }
}
