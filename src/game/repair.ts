import type { BuildingId } from '../data/types';
import { maxBuildingHp, maxTowerHp, maxWallEdgeHp } from './combat';
import { towerRanks, wallRank } from './keep';
import { sidesToMend } from './walls';

export type RepairTarget = 'wall' | `tower-${number}` | BuildingId;

export type RepairSnap = {
  buildingLevels: Record<BuildingId, number>;
  towerLevels: number[];
  buildingHp: Record<BuildingId, number>;
  towerHp: number[];
  wallHp: number[];
  outposts?: boolean[];
};

export type RepairPart = { hp: number; max: number };

/** What the target is made of: the sides of the wall, one part for anything else, none if it isn't built. */
export function repairParts(s: RepairSnap, target: RepairTarget): RepairPart[] {
  if (target === 'wall') {
    const max = maxWallEdgeHp(wallRank(s));
    return max > 0 ? sidesToMend(s.outposts, wallRank(s)).map((i) => ({ hp: s.wallHp[i] ?? max, max })) : [];
  }
  const tower = /^tower-(\d)$/.exec(target);
  if (tower) {
    const i = Number(tower[1]);
    const lv = towerRanks(s)[i] ?? 0;
    const max = maxTowerHp(lv > 0, lv);
    return max > 0 ? [{ hp: s.towerHp[i] ?? max, max }] : [];
  }
  const id = target as BuildingId;
  const max = maxBuildingHp(id, s.buildingLevels[id] ?? 0);
  return max > 0 ? [{ hp: s.buildingHp[id] ?? max, max }] : [];
}

/** Wood needed to bring every part back to full. `heals` is the health one piece puts back, see `woodHeals`. */
export function repairWood(parts: RepairPart[], heals: number): number {
  return parts.reduce((n, p) => n + Math.ceil(Math.max(0, p.max - p.hp) / heals), 0);
}

/** Spends wood on the weakest part first and returns the new health of each part. */
export function applyRepair(parts: RepairPart[], wood: number, heals: number): number[] {
  const hp = parts.map((p) => p.hp);
  for (let n = 0; n < wood; n++) {
    let weakest = -1;
    parts.forEach((p, i) => {
      if (hp[i] < p.max && (weakest < 0 || hp[i] < hp[weakest])) weakest = i;
    });
    if (weakest < 0) break;
    hp[weakest] = Math.min(parts[weakest].max, hp[weakest] + heals);
  }
  return hp;
}
