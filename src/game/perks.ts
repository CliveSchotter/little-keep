import type { BuildingId } from '../data/types';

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

/** How much further towers shoot with an archery range, in % of the world. */
export function towerExtra(levels: Levels): number {
  return 0.75 * (levels.archery ?? 0);
}
