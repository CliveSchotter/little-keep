import type { BuildingId } from '../../data/types';
import { clampToWalls } from '../combat';
import { MINE_YARDS, inWalls, openYards, townOf } from '../town';
import { nextWall, wallLook, wallPieces, wallPoint, wallRuns, WALL_MAX_RANK, WALL_NAMES } from '../walls';

const snap = (towerLevels: number[], castle: number, levelsSeen?: number) => ({
  towerLevels,
  buildingLevels: { castle } as Record<BuildingId, number>,
  levelsSeen,
});

it('looks hurt below half its health and broken at none', () => {
  expect([46, 23, 22, 1, 0].map((hp) => wallLook(hp, 46))).toEqual(['ok', 'ok', 'hurt', 'hurt', 'down']);
});

it('covers a stretch without gaps', () => {
  const pieces = wallPieces(333, 64);
  let at = 0;
  for (const [start, size] of pieces) {
    expect(start).toBe(at);
    at += size;
  }
  expect(at).toBe(333);
  expect(wallPieces(10, 64)).toEqual([[0, 10]]);
});

it('runs from corner to corner on every map, with the gate on the road', () => {
  for (const n of [1, 2, 3, 4, 10]) {
    const town = townOf(n);
    const { ring } = town;
    expect(wallRuns(town, 0)).toEqual([{ flat: true, x: ring.l, y: ring.t, length: ring.r - ring.l }]);
    expect(wallRuns(town, 2)[0]).toMatchObject({ flat: false, x: ring.r, y: ring.t });
    const [west, east] = wallRuns(town, 3);
    expect((west.x + west.length + east.x) / 2).toBeCloseTo(50);
    expect(east.x + east.length).toBeCloseTo(ring.r);
  }
});

it('says what the next wall takes', () => {
  expect(nextWall(snap([1, 1, 0, 0], 1))).toMatchObject({ rank: 1, have: 2, text: 'Build a tower on all four corners (2 of 4).' });
  expect(nextWall(snap([3, 2, 2, 2], 3))).toMatchObject({ rank: 3, name: WALL_NAMES[3], have: 1 });
  expect(nextWall(snap([2, 2, 2, 2], 2, 8))!.text).toBe('Grow the Camp Hut to level 3. Then upgrade all four towers.');
  expect(nextWall(snap([2, 2, 2, 2], 2, 4))!.text).toContain('level 3, from level 9.');
  expect(nextWall(snap([WALL_MAX_RANK, WALL_MAX_RANK, WALL_MAX_RANK, WALL_MAX_RANK], 5))).toBeNull();
});

describe('the yard round the mine', () => {
  const yard = MINE_YARDS[0].ring;
  const full = [46, 46, 46, 46];
  const broken = [46, 46, 46, 0];

  it('opens once both mine towers and a wall stand', () => {
    expect(openYards([true, true], 0)).toEqual([]);
    expect(openYards([true, false], 2)).toEqual([]);
    expect(openYards(undefined, 2)).toEqual([]);
    expect(openYards([true, true], 1)).toEqual([0]);
  });

  it.each([1, 2, 3, 4, 10])('joins the camp on map %i, with no wall between them', (n) => {
    const town = townOf(n, [0]);
    const runs = wallRuns(town, 3);
    const south = runs.filter((r) => r.flat && r.y === town.ring.b);
    expect(south.some((r) => r.x + r.length > yard.l + 0.01 && r.x < yard.r - 0.01)).toBe(false);
    expect(runs.filter((r) => !r.flat).map((r) => r.x)).toEqual([yard.l, yard.r]);
    expect(runs.every((r) => r.length > 0)).toBe(true);
    expect(inWalls(town.ring, town.yards, { x: 60, y: 76.3 })).toBe(true);
    expect(town.tiles).toContain('1,2');
    expect(wallPoint(town, { x: 60, y: 83 })).toEqual({ x: 60, y: yard.b });
  });

  it('stops trolls from every side until the south side breaks', () => {
    const { ring, yards } = townOf(1, [0]);
    const step = (x: number, y: number, nx: number, ny: number, hp: number[]) => clampToWalls(x, y, nx, ny, hp, 1, ring, yards).hit;
    const south = { kind: 'wall', i: 3 };
    expect(step(60, 83, 60, 82, full)).toEqual(south);
    expect(step(53, 72, 54, 71.5, full)).toEqual(south);
    expect(step(67, 72, 66, 71.5, full)).toEqual(south);
    expect(step(45, 65, 45, 64, full)).toEqual(south);
    expect(step(60, 83, 60, 82, broken)).toBeNull();
    // One that got in before a repair walks on into the camp.
    expect(step(58, 65, 57.6, 63.9, full)).toBeNull();
  });
});
