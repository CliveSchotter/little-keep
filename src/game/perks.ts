import type { BuildingId } from '../data/types';
import { ringGrowth, type Ring } from './town';

/** What the buildings of the later maps do for you, by their level. */
type Levels = Partial<Record<BuildingId, number>>;

/** Health one piece of wood puts back. The stonecutter makes it go further. */
export function woodHeals(levels: Levels): number {
  return 10 + 5 * (levels.mason ?? 0);
}

/** The stable: how many times faster heroes walk. */
export function pace(levels: Levels): number {
  return 1 + 0.08 * (levels.stable ?? 0);
}

/** The fairy fountain: experience with its bonus, in whole points. */
export function withBonus(xp: number, levels: Levels): number {
  return Math.round(xp * (1 + 0.25 * (levels.fountain ?? 0)));
}

/** How much further towers shoot, in % of the world: corners further apart have more wall to look after, and the archery range helps. */
export function towerExtra(ring: Ring, levels: Levels): number {
  return ringGrowth(ring) * 0.5 + 1.5 * (levels.archery ?? 0);
}
