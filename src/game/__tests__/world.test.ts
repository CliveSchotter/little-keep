import {
  CAMP_COL,
  CAMP_ROW,
  MINES,
  buildingPhase,
  cellKey,
  distPct,
  flyPath,
  localToWorld,
  mineIsOpen,
  spawnEdge,
  startRevealed,
  tileOf,
  tileOrigin,
} from '../world';

describe('world grid', () => {
  it('treats the centre of the 3×3 map as camp', () => {
    expect(cellKey(CAMP_COL, CAMP_ROW)).toBe('1,1');
    expect(startRevealed()).toEqual(['1,1']);
    expect(tileOf(50, 50)).toEqual({ c: 1, r: 1 });
    expect(tileOrigin(1, 1)).toEqual({ x: (1 / 3) * 100, y: (1 / 3) * 100 });
  });

  it('clamps world percentages onto the map and converts local tile coords', () => {
    expect(tileOf(-10, 200)).toEqual({ c: 0, r: 2 });
    expect(tileOf(99, 1)).toEqual({ c: 2, r: 0 });
    expect(localToWorld(1, 0, 0.5, 0.44)).toEqual({
      x: ((1 + 0.5) / 3) * 100,
      y: ((0 + 0.44) / 3) * 100,
    });
  });

  it('keeps the gold vein covered until every cover tree is chopped', () => {
    const mine = MINES[0];
    expect(mineIsOpen(mine, {})).toBe(false);
    expect(mineIsOpen(mine, { 'cover-n0': true, 'cover-n1': true })).toBe(false);
    expect(mineIsOpen(mine, ['cover-n0', 'cover-n1', 'cover-n2'])).toBe(true);
  });

  it('spawns each wave from a rotating map edge', () => {
    expect(spawnEdge(0)).toEqual({ x: 8, y: 8 });
    expect(spawnEdge(1).x).toBe(92);
    expect(spawnEdge(2).y).toBe(92);
    expect(spawnEdge(3).x).toBe(8);
  });

  it('maps building levels onto early / mid / late phases without growing the plot', () => {
    expect(buildingPhase(1, 5)).toBe(1);
    expect(buildingPhase(3, 5)).toBe(2);
    expect(buildingPhase(5, 5)).toBe(3);
  });

  it('measures percent-space distance with hypot', () => {
    expect(distPct(0, 0, 3, 4)).toBe(5);
  });
});

describe('thrown pieces', () => {
  it('leave the hero and only ever get nearer the store', () => {
    const hero = { x: 55.2, y: 58 };
    const store = { x: 49.2, y: 57 };
    const path = flyPath(hero, store);
    expect(path[0]).toEqual(hero);
    expect(path[path.length - 1]).toEqual(store);
    for (let i = 1; i < path.length; i++) expect(path[i].x).toBeLessThan(path[i - 1].x);
  });
});
