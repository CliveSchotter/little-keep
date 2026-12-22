import type { BuildingId } from '../../data/types';
import { applyRepair, repairParts, repairWood, type RepairSnap } from '../repair';

const zero: Record<BuildingId, number> = { castle: 0, wall: 0, farm: 0, hut: 0, workshop: 0, lookout: 0, mill: 0 };

const snap = (over: Partial<RepairSnap> = {}): RepairSnap => ({
  buildingLevels: { ...zero, castle: 1 },
  towerLevels: [1, 1, 1, 1],
  buildingHp: { ...zero, castle: 56 },
  towerHp: [36, 36, 36, 36],
  wallHp: [46, 46, 46, 46],
  ...over,
});

describe('repair', () => {
  it('asks for nothing when all is well', () => {
    expect(repairWood(repairParts(snap(), 'wall'))).toBe(0);
    expect(repairWood(repairParts(snap(), 'tower-0'))).toBe(0);
    expect(repairWood(repairParts(snap(), 'castle'))).toBe(0);
  });

  it('has no parts for things that are not built', () => {
    const s = snap({ towerLevels: [1, 0, 0, 0] });
    expect(repairParts(s, 'tower-1')).toEqual([]);
    expect(repairParts(s, 'wall')).toEqual([]);
    expect(repairParts(s, 'farm')).toEqual([]);
  });

  it('brings a fallen cement tower back to full', () => {
    const parts = repairParts(snap({ towerLevels: [4, 4, 4, 4], towerHp: [0, 66, 66, 66] }), 'tower-0');
    expect(repairWood(parts)).toBe(7);
    expect(applyRepair(parts, 7)).toEqual([66]);
  });

  it('patches the weakest wall side first', () => {
    const parts = repairParts(snap({ wallHp: [46, 0, 30, 46] }), 'wall');
    expect(repairWood(parts)).toBe(7);
    expect(applyRepair(parts, 1)).toEqual([46, 10, 30, 46]);
    expect(applyRepair(parts, 7)).toEqual([46, 46, 46, 46]);
  });
});
