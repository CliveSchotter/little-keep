import type { Foe } from '../combat';
import { inRing, townOf } from '../town';
import { nextRaidDelay, PATROL_MS, spreadOut, trollMarks } from '../raids';

const { ring } = townOf(1);

const troll = (id: string, x: number, y: number, hp = 3): Foe => ({ id, x, y, hp, max: 3, coins: 8, nextBash: 0 });

describe('raid timing', () => {
  it('keeps sending trolls after the chapter groups are spent', () => {
    expect(nextRaidDelay(0, 2, 0)).toBe(9000);
    expect(nextRaidDelay(1, 2, 2)).toBe(26000);
    expect(nextRaidDelay(2, 2, 0)).toBe(PATROL_MS);
    expect(nextRaidDelay(40, 2, 0)).toBe(PATROL_MS);
  });

  it('holds patrols back while a troll is still about', () => {
    expect(nextRaidDelay(2, 2, 1)).toBeNull();
  });
});

describe('troll markers', () => {
  const world = { w: 2400, h: 2400 };
  const box = { width: 400, height: 700 };
  const cam = { x: -1000, y: -850 };

  it('knows the camp from the woods', () => {
    expect(inRing(ring, { x: 50, y: 50 })).toBe(true);
    expect(inRing(ring, { x: 20, y: 50 })).toBe(false);
  });

  it('points from the screen edge to a troll out of view', () => {
    const [mark] = trollMarks([troll('a', 90, 50)], cam, world, box, ring);
    expect(mark).toMatchObject({ x: 358, y: 350, deg: 0, count: 1, edge: true, kind: 'troll' });
  });

  it('shares one marker between trolls in the same direction', () => {
    const marks = trollMarks([troll('a', 90, 50), troll('b', 95, 50), troll('c', 5, 50)], cam, world, box, ring);
    expect(marks.map((m) => m.count)).toEqual([2, 1]);
    const mixed = trollMarks([troll('a', 90, 50), { ...troll('b', 95, 50), kind: 'giant' }], cam, world, box, ring);
    expect(mixed.map((m) => m.kind)).toEqual(['giant']);
  });

  it('marks a visible troll only when it is in the camp', () => {
    expect(trollMarks([troll('a', 50, 50)], cam, world, box, ring)).toMatchObject([{ x: 200, y: 298, edge: false }]);
    // Drawn smaller, a troll is lower, and so is its arrow.
    expect(trollMarks([troll('a', 50, 50)], cam, world, box, ring, [], 0.5)).toMatchObject([{ x: 200, y: 324 }]);
    expect(trollMarks([troll('a', 50, 50)], { x: -1000, y: -850 }, world, { width: 0, height: 0 }, ring)).toEqual([]);
    expect(trollMarks([troll('a', 50, 50, 0)], cam, world, box, ring)).toEqual([]);
  });
});

describe('spreadOut', () => {
  it('separates trolls that stopped on the same spot in the camp', () => {
    let foes = [troll('a', 47, 55), troll('b', 47, 55)];
    for (let i = 0; i < 40; i++) foes = spreadOut(foes, 0.1, ring);
    expect(Math.hypot(foes[0].x - foes[1].x, foes[0].y - foes[1].y)).toBeGreaterThanOrEqual(3);
    expect(foes.every((f) => inRing(ring, f))).toBe(true);
  });

  it('leaves trolls outside the camp alone', () => {
    const foes = [troll('a', 10, 10), troll('b', 10, 10)];
    expect(spreadOut(foes, 0.1, ring)).toEqual(foes);
  });
});
