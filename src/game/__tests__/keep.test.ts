import type { BuildingId } from '../../data/types';
import {
  KEEP_EXTRA_LEVEL,
  TOWER_MAX_RANK,
  hydrateTowers,
  keepCanGrow,
  keepRank,
  towerCanGrow,
  towerCap,
  towerRanks,
  towersBuilt,
  wallRank,
  type KeepSnap,
} from '../keep';

const buildings = (over: Partial<Record<BuildingId, number>> = {}): Record<BuildingId, number> => ({
  castle: 1,
  wall: 0,
  farm: 0,
  hut: 0,
  workshop: 0,
  lookout: 0,
  mill: 0,
  bakery: 0,
  cottage: 0,
  mason: 0,
  stable: 0,
  fountain: 0,
  archery: 0,
  inn: 0,
  ...over,
});

function snap(partial: Partial<KeepSnap> = {}): KeepSnap {
  return {
    buildingLevels: { ...buildings(), ...partial.buildingLevels },
    towerLevels: partial.towerLevels ?? [0, 0, 0, 0],
    fortLevel: partial.fortLevel,
  };
}

describe('keep ranks', () => {
  it('clamps tower ranks to 0–4 and counts only planted towers', () => {
    expect(towerRanks(snap({ towerLevels: [1, 0, 9, -2] }))).toEqual([1, 0, 4, 0]);
    expect(towersBuilt(snap({ towerLevels: [1, 0, 2, 0] }))).toBe(2);
    expect(towerRanks(snap({ towerLevels: [1, 2] }))).toEqual([0, 0, 0, 0]);
  });

  it('gives no wall rank until all four towers are planted, then uses the lowest', () => {
    expect(wallRank(snap({ towerLevels: [3, 3, 3, 0] }))).toBe(0);
    expect(wallRank(snap({ towerLevels: [3, 2, 4, 2] }))).toBe(2);
  });

  it('caps tower growth at the hut rank', () => {
    const early = snap({ buildingLevels: buildings({ castle: 1 }), towerLevels: [1, 1, 1, 1] });
    expect(keepRank(early)).toBe(1);
    expect(towerCap(early)).toBe(1);
    expect(towerCanGrow(early, 0).ok).toBe(false);
    const afterHut = snap({
      buildingLevels: buildings({ castle: 3 }),
      towerLevels: [1, 1, 1, 1],
    });
    expect(towerCap(afterHut)).toBe(3);
    expect(towerCanGrow(afterHut, 0)).toMatchObject({ ok: true, next: 2 });
  });

  it('blocks hut growth until every corner is planted at the current hut rank', () => {
    expect(keepCanGrow(snap({ towerLevels: [1, 1, 1, 0] })).ok).toBe(false);
    expect(keepCanGrow(snap({ towerLevels: [1, 1, 1, 1] })).ok).toBe(true);
    const hut2 = snap({
      buildingLevels: buildings({ castle: 2 }),
      towerLevels: [1, 1, 1, 1],
    });
    expect(keepCanGrow(hut2).ok).toBe(false);
    expect(
      keepCanGrow(
        snap({
          buildingLevels: buildings({ castle: 2 }),
          towerLevels: [2, 2, 2, 2],
        })
      ).ok
    ).toBe(true);
  });

  it('hydrates old 0/1 tower saves that stored the ring rank on fortLevel', () => {
    expect(hydrateTowers([1, 0, 1, 1], 3)).toEqual({
      towerLevels: [3, 0, 3, 3],
      fortLevel: 0,
    });
    expect(hydrateTowers([2, 2, 3, 2], 1)).toEqual({
      towerLevels: [2, 2, 3, 2],
      fortLevel: 2,
    });
  });

  it('unlocks the extra mill pad at hut level 3', () => {
    expect(KEEP_EXTRA_LEVEL).toBe(3);
    expect(TOWER_MAX_RANK).toBe(4);
  });
});
