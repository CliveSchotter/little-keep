import {
  clampToWalls,
  hordeSize,
  maxBuildingHp,
  maxTowerHp,
  maxWallEdgeHp,
} from '../combat';
import { townOf } from '../town';

const FORT = townOf(1).ring;

describe('combat hit points', () => {
  it('scales castle HP with level and treats lookout and wall as unhittable buildings', () => {
    expect(maxBuildingHp('castle', 1)).toBe(56);
    expect(maxBuildingHp('castle', 3)).toBe(88);
    expect(maxBuildingHp('lookout', 4)).toBe(0);
    expect(maxBuildingHp('wall', 4)).toBe(0);
    expect(maxBuildingHp('farm', 0)).toBe(0);
    expect(maxBuildingHp('farm', 2)).toBe(42);
  });

  it('gives unplaced towers no HP and scales placed towers with the fort', () => {
    expect(maxTowerHp(false, 4)).toBe(0);
    expect(maxTowerHp(true, 1)).toBe(36);
    expect(maxTowerHp(true, 3)).toBe(56);
  });

  it('gives no wall HP before the first fort rank', () => {
    expect(maxWallEdgeHp(0)).toBe(0);
    expect(maxWallEdgeHp(1)).toBe(46);
  });
});

describe('hordeSize', () => {
  it('starts small and caps at 8', () => {
    expect(hordeSize(1, 1)).toBe(2);
    expect(hordeSize(9, 1)).toBe(5);
    expect(hordeSize(20, 10)).toBe(8);
  });
});

describe('clampToWalls', () => {
  const walls = [10, 10, 10, 10];

  it('does not clamp when the fort is not built', () => {
    expect(clampToWalls(50, 30, 50, 40, walls, 0, FORT)).toEqual({
      x: 50,
      y: 40,
      hit: null,
    });
  });

  it('stops a northward crossing on a living north wall', () => {
    const hit = clampToWalls(50, FORT.t - 4, 50, FORT.t + 1, walls, 1, FORT);
    expect(hit).toEqual({ x: 50, y: FORT.t - 0.6, hit: { kind: 'wall', i: 0 } });
  });

  it('lets a crossing through when that wall edge is already down', () => {
    const open = [0, 10, 10, 10];
    const hit = clampToWalls(50, FORT.t - 4, 50, FORT.t + 1, open, 1, FORT);
    expect(hit).toEqual({ x: 50, y: FORT.t + 1, hit: null });
  });
});
