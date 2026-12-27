import { ALL_SITES, padFor } from '../pads';
import type { BuildingId } from '../../data/types';
import { clampToWalls } from '../combat';
import { OPEN_SCALE, inWalls, openYards, townOf } from '../town';
import {
  WALL_MAX_RANK, WALL_NAMES, fullWallHp, gateOpen, gateways, nextWall, runesFlash, savedWallHp, sidesToMend, thornPrick, wallBash, wallLook, wallPieces, wallPoint, wallRuns, wallSides,
} from '../walls';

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
    expect((west.x + west.length + east.x) / 2).toBeCloseTo(town.gate);
    expect(east.x + east.length).toBeCloseTo(ring.r);
  }
});

describe('the gates', () => {
  const town = townOf(4, [0]);
  const { b } = town.ring;
  const [camp, mine] = gateways(town);
  const mid = (gate: [number, number]) => (gate[0] + gate[1]) / 2;

  it('fill every opening of the south wall', () => {
    expect(gateways(townOf(4))).toHaveLength(1);
    const runs = wallRuns(town, 3);
    for (const [from, to] of [camp, mine]) {
      expect(runs.every((run) => run.x + run.length <= from + 0.001 || run.x >= to - 0.001)).toBe(true);
    }
  });

  it('open for the hero, one at a time', () => {
    expect(gateOpen(camp, b, { x: 46, y: 45 }, [])).toBe(false);
    expect(gateOpen(camp, b, { x: mid(camp), y: b + 4 }, [])).toBe(true);
    expect(gateOpen(mine, b, { x: mid(camp), y: b + 4 }, [])).toBe(false);
    expect(gateOpen(mine, b, { x: mid(mine), y: b - 3 }, [])).toBe(true);
  });

  it('stay shut on a raider until the hero is in them', () => {
    const raider = [{ x: mid(camp) + 1, y: b + 0.6 }];
    expect(gateOpen(camp, b, { x: 46, y: 45 }, raider)).toBe(false);
    expect(gateOpen(camp, b, { x: mid(camp), y: b - 4 }, raider)).toBe(false);
    expect(gateOpen(camp, b, { x: mid(camp), y: b - 1 }, raider)).toBe(true);
  });
});

it('says what the next wall takes', () => {
  expect(nextWall(snap([1, 1, 0, 0], 1))).toMatchObject({ rank: 1, have: 2, text: 'Build a tower on all four corners (2 of 4).' });
  expect(nextWall(snap([3, 2, 2, 2], 3))).toMatchObject({ rank: 3, name: WALL_NAMES[3], have: 1 });
  expect(nextWall(snap([2, 2, 2, 2], 2, 8))!.text).toBe('Grow the Camp Hut to level 3. Then upgrade all four towers.');
  expect(nextWall(snap([2, 2, 2, 2], 2, 4))!.text).toContain('level 3, from level 9.');
  expect(nextWall(snap([WALL_MAX_RANK, WALL_MAX_RANK, WALL_MAX_RANK, WALL_MAX_RANK], 5))).toBeNull();
});

describe('the yard round the mine', () => {
  it('opens once both mine towers and a wall stand', () => {
    expect(openYards([true, true], 0)).toEqual([]);
    expect(openYards([true, false], 2)).toEqual([]);
    expect(openYards(undefined, 2)).toEqual([]);
    expect(openYards([true, true], 1)).toEqual([0]);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('hangs under the south wall of map %i, with a door to it', (n) => {
    const town = townOf(n, [0]);
    expect(wallSides(town)).toEqual([0, 1, 2, 3, 4]);
    const south = wallRuns(town, 3);
    const [yard] = town.yards;
    for (const x of [town.gate, (yard.door[0] + yard.door[1]) / 2]) expect(south.some((r) => x > r.x && x < r.x + r.length)).toBe(false);
    expect(south[south.length - 1].x + south[south.length - 1].length).toBeCloseTo(town.ring.r);
    expect([...south, ...wallRuns(town, 4)].every((r) => r.length > 0)).toBe(true);
    expect(inWalls(town.ring, town.yards, town.mine)).toBe(true);
    expect(town.tiles).toContain('1,2');
    const under = { x: town.mine.x, y: yard.b + 1 };
    expect(wallPoint(town, under)).toEqual({ x: under.x, y: yard.b });
  });

  it('stops trolls from every side, and keeps the camp shut when it breaks', () => {
    const { ring, yards } = townOf(1, [0]);
    const step = (x: number, y: number, nx: number, ny: number, hp: number[]) => clampToWalls(x, y, nx, ny, hp, 1, ring, yards).hit;
    const full = fullWallHp(1);
    const broken = [46, 46, 46, 46, 0];
    const mine = { kind: 'wall', i: 4 };
    const south = { kind: 'wall', i: 3 };
    expect(step(60, 83, 60, 82, full)).toEqual(mine);
    expect(step(53, 72, 54, 71.5, full)).toEqual(mine);
    expect(step(67, 72, 66, 71.5, full)).toEqual(mine);
    expect(step(45, 65, 45, 64, full)).toEqual(south);
    expect(step(60, 83, 60, 82, broken)).toBeNull();
    expect(step(58, 65, 57.6, 64, broken)).toEqual(south);
  });

  it('is only there to mend while it stands', () => {
    expect(sidesToMend([true, true], 1)).toEqual([0, 1, 2, 3, 4]);
    expect(sidesToMend([true, false], 1)).toEqual([0, 1, 2, 3]);
  });
});

describe('what each wall does', () => {
  it('gets stronger and keeps the powers before it', () => {
    expect([1, 2, 3, 4].map((r) => fullWallHp(r)[0])).toEqual([46, 70, 100, 140]);
    expect([1, 2, 3, 4].map((r) => wallBash(r, 'goblin', 1))).toEqual([1, 0.5, 0.5, 0.5]);
    expect(wallBash(4, 'giant', 3)).toBe(3);
    expect(wallBash(4, undefined, 1)).toBe(1);
    expect([1, 2, 3, 4].map(thornPrick)).toEqual([0, 0, 0.25, 0.25]);
    expect(runesFlash(3, undefined, 0)).toBe(false);
    expect(runesFlash(4, undefined, 0)).toBe(true);
    expect(runesFlash(4, 1000, 8999)).toBe(false);
    expect(runesFlash(4, 1000, 9000)).toBe(true);
  });
});

it('carries the walls of older saves over', () => {
  expect(savedWallHp([88, 44, 0, 88], 4)).toEqual([140, 70, 0, 140, 140]);
  expect(savedWallHp([46, 46, 46, 46], 1)).toEqual([46, 46, 46, 46, 46]);
  expect(savedWallHp(undefined, 2)).toEqual([70, 70, 70, 70, 70]);
  expect(savedWallHp([0, 0, 0, 0], 0)).toEqual([0, 0, 0, 0, 0]);
  expect(savedWallHp([100, 30.5, 0, 100, 12], 3)).toEqual([100, 30.5, 0, 100, 12]);
});

describe('the camp opened up by a mine', () => {
  const before = townOf(4);
  const after = townOf(4, [0]);

  it('draws everything smaller on the same land', () => {
    expect([before.scale, after.scale]).toEqual([1, OPEN_SCALE]);
    expect([after.ring, after.slots]).toEqual([before.ring, before.slots]);
    for (const site of ALL_SITES) {
      const [was, is] = [padFor(site, 1, before), padFor(site, 1, after)];
      expect([is.x, is.y]).toEqual([was.x, was.y]);
      expect(is.size).toBeCloseTo(was.size * OPEN_SCALE);
    }
  });

  it('keeps the gate on the road, narrower, with wall between it and the door to the mine', () => {
    const [[was]] = gateways(before);
    const [[from, to], door] = gateways(after);
    expect(from).toBeGreaterThan(was);
    expect((from + to) / 2).toBeCloseTo(after.gate);
    const [{ l, r }] = after.yards;
    expect(door[0] > l && door[1] < r).toBe(true);
    expect(to < l || from > r).toBe(true);
  });
});
