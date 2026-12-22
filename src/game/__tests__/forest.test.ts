import { pineSize } from '../../components/Forest';
import { FOREST, inCampClearing } from '../forest';
import { MINES, TREES } from '../world';

describe('forest', () => {
  it('draws every choppable tree exactly once, where it is chopped', () => {
    const mains = FOREST.filter((p) => p.main);
    expect(mains).toHaveLength(TREES.length);
    for (const t of TREES) {
      expect(mains.find((p) => p.id === t.id)).toMatchObject({ owner: t.id, x: t.x, y: t.y });
    }
  });

  it('gives every extra pine a real tree to fall with', () => {
    const ids = new Set(TREES.map((t) => t.id));
    expect(FOREST.length).toBeGreaterThan(TREES.length * 5);
    expect(FOREST.every((p) => ids.has(p.owner))).toBe(true);
    expect(new Set(FOREST.map((p) => p.id)).size).toBe(FOREST.length);
  });

  it('keeps extra pines out of the camp', () => {
    expect(FOREST.filter((p) => !p.main && inCampClearing(p.x, p.y))).toEqual([]);
  });

  it('leaves no pine over the gold vein once its cover is chopped', () => {
    const mine = MINES[0];
    const left = FOREST.filter((p) => !p.main && !mine.cover.includes(p.owner));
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
