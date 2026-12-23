import { pineSize } from '../../components/Forest';
import { FOREST, inCampClearing, nearestTree, pineById, treeOnWalk } from '../forest';
import { townOf } from '../town';
import { CHOP_REACH, MINES, TREES } from '../world';

describe('forest', () => {
  it('draws every big pine exactly once, where it is chopped', () => {
    const mains = FOREST.filter((p) => p.main);
    expect(mains).toHaveLength(TREES.length);
    for (const t of TREES) {
      expect(mains.find((p) => p.id === t.id)).toMatchObject({ x: t.x, y: t.y });
    }
  });

  it('stays a full forest around the big pines', () => {
    expect(FOREST.length).toBeGreaterThan(TREES.length * 5);
    expect(new Set(FOREST.map((p) => p.id)).size).toBe(FOREST.length);
  });

  it('never stands a small pine right in front of a big one', () => {
    const extras = FOREST.filter((p) => !p.main);
    for (const t of TREES) {
      expect(extras.filter((p) => Math.abs(p.x - t.x) < 1.5 && p.y > t.y && p.y < t.y + 4)).toEqual([]);
    }
  });

  it('keeps extra pines out of the camp', () => {
    expect(FOREST.filter((p) => !p.main && inCampClearing(p.x, p.y, townOf(1).ring))).toEqual([]);
  });

  it('leaves no pine over the gold vein once its cover is chopped', () => {
    const mine = MINES[0];
    const left = FOREST.filter((p) => !p.main);
    // Map widths of a small phone, a large phone and a desktop window. The mine is drawn 72px wide.
    for (const world of [1300, 2010, 4300]) {
      const half = (36 / world) * 100;
      const over = left.filter((p) => {
        const { w, h } = pineSize(p, world);
        const halfW = (w / 2 / world) * 100;
        const top = p.y - ((h - 12) / world) * 100;
        return Math.abs(p.x - mine.x) < halfW + half * 0.8 && p.y > mine.y && top < mine.y + half * 0.8;
      });
      expect(over).toEqual([]);
    }
  });

  it('lets you chop every pine you can see, each for some wood', () => {
    for (const p of FOREST) {
      expect(p.wood).toBeGreaterThan(0);
      expect(pineById(p.id)).toBe(p);
      expect(nearestTree(p.x, p.y, CHOP_REACH, {})?.id).toBe(p.id);
    }
  });

  it('fells one tree per chop: the next closest is still standing', () => {
    const p = FOREST[0];
    const next = nearestTree(p.x, p.y, 100, { [p.id]: true });
    expect(next).toBeDefined();
    expect(next?.id).not.toBe(p.id);
  });

  it('cuts a small pine on the walk only when it stands in the path', () => {
    const p = FOREST.find((q) => !q.main && TREES.every((t) => Math.hypot(t.x - q.x, t.y - q.y) > CHOP_REACH + 1))!;
    expect(p).toBeDefined();
    const others = Object.fromEntries(FOREST.filter((q) => q !== p).map((q) => [q.id, true]));
    expect(treeOnWalk(p.x, p.y + 1, 0, -1, others)?.id).toBe(p.id);
    expect(treeOnWalk(p.x, p.y + 1, 0, 1, others)).toBeUndefined();
    expect(treeOnWalk(p.x + 3, p.y, -1, 0, others)).toBeUndefined();
    expect(nearestTree(p.x + 3, p.y, CHOP_REACH, others)?.id).toBe(p.id);
  });

  it('is sorted back to front', () => {
    expect(FOREST.every((p, i) => i === 0 || FOREST[i - 1].y <= p.y)).toBe(true);
  });
});
