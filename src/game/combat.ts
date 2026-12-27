import type { BuildingId } from '../data/types';
import type { MonsterKind } from './monsters';
import type { Ring, Yard } from './town';

export const BASH_MS = 720;
export const BASH_REACH = 5.4;

/** `still` ones guard a place in the woods and never walk to the camp. Dazed ones neither walk nor bash for a moment. */
export type Foe = { id: string; x: number; y: number; coins: number; hp: number; max: number; nextBash: number; raided?: boolean; still?: boolean; /** Woken by chopping: it goes for the camp, but is no raid. */ wild?: boolean; /** Until then a woken creature stands and faces the hero. */ setsOff?: number; dazedUntil?: number; boss?: 'thump'; /** A troll when it is left out. */ kind?: MonsterKind } & FoeTricks;

/** For `tricks.ts`. */
type FoeTricks = {
  /** Under the wall until then, and which side it goes under. */
  digsUntil?: number;
  digsSide?: number;
  /** Has fallen apart already. */
  split?: boolean;
  /** Was hidden, and has been seen. */
  seen?: boolean;
  nextSpell?: number;
  castsUntil?: number;
  /** An arrow last bounced off it. */
  blockedAt?: number;
};

/** Thump the drum troll takes more shooing than a giant. */
export const BOSS_HP = 40;

export type BashHit =
  | { kind: 'wall'; i: number }
  | { kind: 'tower'; i: number }
  | { kind: 'building'; id: BuildingId };

export function maxBuildingHp(id: BuildingId, level: number): number {
  if (id === 'castle') return 40 + Math.max(1, level) * 16;
  if (id === 'lookout' || id === 'wall') return 0;
  if (level <= 0) return 0;
  return 18 + level * 12;
}

export function maxTowerHp(placed: boolean, fortLevel: number): number {
  if (!placed) return 0;
  return 26 + Math.max(1, fortLevel) * 10;
}

/** Health of each side, by the wall's rank. */
const WALL_HP = [0, 46, 70, 100, 140];

export function maxWallEdgeHp(fortLevel: number): number {
  return WALL_HP[Math.max(0, Math.min(WALL_HP.length - 1, fortLevel))];
}

export function hordeSize(levelN: number, wave: number): number {
  return Math.min(8, 2 + Math.floor(levelN / 3) + Math.max(0, wave - 1));
}

export function clampToWalls(
  x: number,
  y: number,
  nx: number,
  ny: number,
  wallHp: number[],
  fortLevel: number,
  ring: Ring,
  yards: Yard[] = []
): { x: number; y: number; hit: BashHit | null } {
  if (fortLevel < 1) return { x: nx, y: ny, hit: null };
  const { l, r, t, b } = ring;
  const pad = 0.6;

  if (y < t && ny >= t - pad && nx >= l && nx <= r && (wallHp[0] ?? 0) > 0) {
    return { x: nx, y: t - pad, hit: { kind: 'wall', i: 0 } };
  }
  for (const yard of yards) {
    if ((wallHp[yard.side] ?? 0) <= 0) continue;
    const hit: BashHit = { kind: 'wall', i: yard.side };
    if (y > yard.b && ny <= yard.b + pad && nx >= yard.l && nx <= yard.r) return { x: nx, y: yard.b + pad, hit };
    if (ny <= yard.t || ny > yard.b) continue;
    if (x < yard.l && nx >= yard.l - pad) return { x: yard.l - pad, y: ny, hit };
    if (x > yard.r && nx <= yard.r + pad) return { x: yard.r + pad, y: ny, hit };
  }
  if (y > b && ny <= b + pad && nx >= l && nx <= r && (wallHp[3] ?? 0) > 0) {
    return { x: nx, y: b + pad, hit: { kind: 'wall', i: 3 } };
  }
  if (x < l && nx >= l - pad && ny >= t && ny <= b && (wallHp[1] ?? 0) > 0) {
    return { x: l - pad, y: ny, hit: { kind: 'wall', i: 1 } };
  }
  if (x > r && nx <= r + pad && ny >= t && ny <= b && (wallHp[2] ?? 0) > 0) {
    return { x: r + pad, y: ny, hit: { kind: 'wall', i: 2 } };
  }
  return { x: nx, y: ny, hit: null };
}
