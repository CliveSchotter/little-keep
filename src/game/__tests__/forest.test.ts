import { pineSize } from '../../components/Forest';
import { FOREST, inCampClearing } from '../forest';
import { MINES, TREES } from '../world';

describe('forest', () => {
  it('draws every choppable tree exactly once, where it is chopped', () => {
    const mains = FOREST.filter((p) => p.main);
    expect(mains).toHaveLength(TREES.length);
    for (const t of TREES) {
      expect(mains.find((p) => p.id === t.id)).toMatchObject({ x: t.x, y: t.y });
    }
  });

  it('stays a full forest around the trees you can chop', () => {
    expect(FOREST.length).toBeGreaterThan(TREES.length * 5);
    expect(new Set(FOREST.map((p) => p.id)).size).toBe(FOREST.length);
  });

  it('never stands a backdrop pine right in front of a tree you can chop', () => {
    const extras = FOREST.filter((p) => !p.main);
    for (const t of TREES) {
      expect(extras.filter((p) => Math.abs(p.x - t.x) < 1.5 && p.y > t.y && p.y < t.y + 4)).toEqual([]);
    }
  });

  it('keeps extra pines out of the camp', () => {
    expect(FOREST.filter((p) => !p.main && inCampClearing(p.x, p.y))).toEqual([]);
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

  it('is sorted back to front', () => {
    expect(FOREST.every((p, i) => i === 0 || FOREST[i - 1].y <= p.y)).toBe(true);
  });
});
