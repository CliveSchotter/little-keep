import { LEVELS } from '../../data/campaign';
import { forestOf, inCampClearing } from '../forest';
import { onSpotPad } from '../spots';
import { townOf } from '../town';
import { CHOP_REACH, distPct, mineIsOpen } from '../world';

describe.each(LEVELS.map((l) => [l.n, l] as const))('the woods of map %i', (n, level) => {
  const woods = forestOf(n);
  const { spot, trail, mine } = level.map;

  it('are full of pines, all different, and out of the camp', () => {
    expect(woods.pines.length).toBeGreaterThan(350);
    expect(woods.byId.size).toBe(woods.pines.length);
    if (n > 1) expect(woods.pines.filter((p) => inCampClearing(p.x, p.y, townOf(n).ring))).toEqual([]);
  });

  it('hide the gold under trees that are really there', () => {
    expect(woods.mines).toHaveLength(1);
    expect(woods.mines[0]).toMatchObject(mine.x === 50 && n === 1 ? { id: 'gold-n' } : mine);
    expect(woods.mines[0].cover.every((id) => woods.byId.has(id))).toBe(true);
    expect(mineIsOpen(woods.mines[0], woods.mines[0].cover)).toBe(true);
  });

  it('leave the trail and the square of the place open', () => {
    const standing = woods.pines.filter((p) => !woods.cover.includes(p.id));
    for (const at of trail.slice(1, -1)) expect(standing.filter((p) => distPct(p.x, p.y, at.x, at.y) < 1.8)).toEqual([]);
    if (!spot?.pad) return;
    expect(standing.filter((p) => distPct(p.x, p.y, spot.pad!.x, spot.pad!.y) < 3)).toEqual([]);
    expect(onSpotPad(spot.pad, spot)).toBe(true);
    // Standing on the square, no gold is in reach that would keep the hero busy.
    expect(distPct(mine.x, mine.y, spot.pad.x, spot.pad.y)).toBeGreaterThan(CHOP_REACH + 4);
  });

  it('put every marked tree inside the field', () => {
    expect(woods.cover).toHaveLength(spot?.cover?.length ?? 0);
    for (const p of woods.pines.filter((q) => q.main)) {
      expect(p.x > 2 && p.x < 98 && p.y > 2 && p.y < 98).toBe(true);
    }
  });
});

it('gives every map different woods', () => {
  const shapes = LEVELS.map((l) => forestOf(l.n).pines.slice(0, 40).map((p) => p.x.toFixed(1)).join());
  expect(new Set(shapes).size).toBe(LEVELS.length);
});
