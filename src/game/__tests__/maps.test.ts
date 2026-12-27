import { LEVELS } from '../../data/campaign';
import { forestOf, inCampClearing } from '../forest';
import { onSpotPad } from '../spots';
import { nearRoad, onFeature } from '../terrain';
import { inRing, landOf, townOf, yardOf } from '../town';
import { CHOP_REACH, distPct, mineIsOpen } from '../world';

describe.each(LEVELS.map((l) => [l.n, l] as const))('the woods of map %i', (n, level) => {
  const woods = forestOf(n);
  const { spot, mine } = level.map;
  const { mine: campMine, posts } = landOf(n);

  it('are full of pines, all different, and out of the camp', () => {
    expect(woods.pines.length).toBeGreaterThan(250);
    expect(woods.byId.size).toBe(woods.pines.length);
    if (n > 1) expect(woods.pines.filter((p) => inCampClearing(p.x, p.y, townOf(n).ring))).toEqual([]);
  });

  it('hide the gold under trees that are really there', () => {
    expect(woods.mines).toHaveLength(2);
    expect(woods.mines[0]).toMatchObject(mine.x === 50 && n === 1 ? { id: 'gold-n' } : mine);
    expect(woods.mines[1]).toEqual(campMine);
    for (const m of woods.mines) {
      expect(m.cover.every((id) => woods.byId.has(id))).toBe(true);
      expect(mineIsOpen(m, m.cover)).toBe(true);
    }
  });

  it('leave room for the watch towers at the mine by the camp', () => {
    const found = forestOf(n, true);
    for (const at of posts) {
      expect(found.pines.filter((p) => distPct(p.x, p.y, at.x, at.y) < 2)).toEqual([]);
      if (spot?.pad) expect(onSpotPad(at, spot)).toBe(false);
    }
  });

  it('lose nothing but the pines of the mine yard when the wall grows round it', () => {
    const ring = yardOf(n, 0);
    const walled = forestOf(n, true, [0]);
    expect(walled.pines.filter((p) => inRing(ring, p))).toEqual([]);
    for (const p of woods.pines) if (Math.abs(p.x - campMine.x) > 10 || p.y < ring.t - 4 || p.y > ring.b + 8) expect(walled.byId.has(p.id)).toBe(true);
    expect(walled.pines.length).toBeGreaterThan(230);
    expect(woods.cover.every((id) => walled.byId.has(id))).toBe(true);
    if (spot) expect(inRing({ l: ring.l - 1, r: ring.r + 1, t: ring.t, b: ring.b }, spot.pad ?? spot)).toBe(false);
  });

  it('leave the roads, the water and the square of the place open', () => {
    const standing = woods.pines.filter((p) => !woods.cover.includes(p.id));
    if (n > 1) expect(standing.filter((p) => nearRoad(n, p.x, p.y) || onFeature(n, p.x, p.y))).toEqual([]);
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
