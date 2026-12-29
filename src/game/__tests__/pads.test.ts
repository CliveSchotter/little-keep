import { HEROES, NOTHING_BUILT } from '../../data/catalog';
import { BAKER, inRing, townOf } from '../town';
import { nextAction, type Around } from '../action';
import { buildPlan, onMap, outpostIndex, type BuildSnap } from '../build';
import { ALL_SITES, hallPad, nearHall, onPad, padFor, planUnder, siteAt, type Pad } from '../pads';
const town = townOf(1);
const HALL_PAD = hallPad(town);
const { flag: FLAG, home: HOME, court: COURT_PADS, plots: PLOTS } = town;
const MAPS = Array.from({ length: 10 }, (_, i) => i + 1);
const sitesOf = (n: number) => ALL_SITES.filter((s) => onMap(s, n));

const snap = (over: Partial<BuildSnap> = {}): BuildSnap => ({
  buildingLevels: { ...NOTHING_BUILT, castle: 1 },
  towerLevels: [0, 0, 0, 0],
  resources: { food: 0, wood: 0, stars: 0, coins: 0 },
  carryingWood: 0,
  carryingCoins: 0,
  buildingFund: {},
  ...over,
});

const around = (over: Partial<Around> = {}): Around => ({
  hero: { x: 20, y: 80 },
  town,
  trollInReach: false,
  under: undefined,
  carrying: 0,
  fullWood: false,
  fullCoins: false,
  damaged: [],
  farmReady: false,
  waiting: [],
  ...over,
});

describe('squares', () => {
  const apart = (a: Pad, b: Pad) => {
    const gap = (a.size + b.size) / 2;
    return Math.abs(a.x - b.x) >= gap || Math.abs(a.y - b.y) >= gap;
  };

  it.each(MAPS)('never overlap each other on map %i, empty or built', (n) => {
    const town = townOf(n);
    for (const level of [0, 1]) {
      const pads = [hallPad(town), ...sitesOf(n).map((s) => padFor(s, s === 'castle' ? 1 : level, town))];
      pads.forEach((a, i) => pads.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
    }
  });

  it('never lie under a building, so the hero is not standing on the next one when it goes up', () => {
    // The towers at the mine have one level, so there is no next one.
    for (const n of MAPS) {
      for (const site of sitesOf(n).filter((s) => outpostIndex(s) < 0)) {
        const at = siteAt(site, townOf(n));
        expect({ n, site, on: onPad({ x: at.x, y: at.y }, padFor(site, 1, townOf(n))) }).toEqual({ n, site, on: false });
      }
    }
  });

  it('leave the start, the friends and the flag clear', () => {
    for (const n of MAPS) {
      const here = townOf(n);
      for (const spot of [here.home, here.flag, ...here.court]) {
        for (const site of sitesOf(n)) expect({ n, site, spot, on: onPad(spot, padFor(site, 1, here)) }).toEqual({ n, site, spot, on: false });
        expect({ n, spot, on: onPad(spot, hallPad(here)) }).toEqual({ n, spot, on: false });
      }
    }
  });

  it('are found under the feet only while they are open', () => {
    const plans = (s: BuildSnap) => sitesOf(1).map((site) => buildPlan(s, site));
    expect(planUnder(PLOTS.farm, plans(snap()), town)?.site).toBe('farm');
    expect(planUnder(PLOTS.farm, [], town)).toBeUndefined();
  });
});

it('keeps the square of the Storage Hall inside the wall of every map, above its gate, and lets the hero store from all of it', () => {
  for (const n of MAPS) {
    const here = townOf(n);
    const pad = hallPad(here);
    const half = pad.size / 2;
    for (const x of [-half, half]) for (const y of [-half, half]) expect(inRing(here.ring, { x: pad.x + x, y: pad.y + y })).toBe(true);
    // The feet are 0.8 below the middle of the hero.
    for (const x of [-half, 0, half]) for (const y of [-half, 0, half]) expect(nearHall({ x: pad.x + x, y: pad.y + y - 0.8 }, here)).toBe(true);
  }
});

type Box = { x: number; y: number; w: number; h: number };
const clear = (a: Box, b: Box) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
const square = ({ x, y, size }: Pad): Box => ({ x, y, w: size, h: size });

describe('the baker', () => {
  it('has a place in every town with a bakery, and only there', () => {
    for (const n of MAPS) expect({ n, baker: Boolean(townOf(n).baker) }).toEqual({ n, baker: onMap('bakery', n) });
  });

  it.each(MAPS.filter((n) => onMap('bakery', n)))('stands by the bakery on map %i, clear of squares, buildings, friends and Old Quill', (n) => {
    const town = townOf(n);
    const { x, y } = town.baker!;
    const her: Box = { ...BAKER, x, y: y - BAKER.h / 2 };
    const bakery = town.plots.bakery!;
    expect(Math.hypot(her.x - bakery.x, her.y - bakery.y)).toBeLessThan(5.5);
    // She only comes once the bakery is built.
    const pads = [hallPad(town), ...sitesOf(n).flatMap((s) => (s === 'castle' || s === 'bakery' ? [1] : [0, 1]).map((level) => padFor(s, level, town)))];
    expect(pads.filter((pad) => !clear(her, square(pad)))).toEqual([]);
    for (const [id, plot] of Object.entries(town.plots)) if (id !== 'bakery') expect({ id, clear: clear(her, { ...plot, h: plot.w }) }).toEqual({ id, clear: true });
    expect(clear(her, town.flag)).toBe(true);
    expect(clear(her, { ...town.home, w: 1, h: 1 })).toBe(true);
    for (const friend of town.court.filter((c) => HEROES.find((h) => h.id === c.id)!.fromMap <= n)) expect({ friend, clear: clear(her, { ...friend, w: 2, h: 2 }) }).toEqual({ friend, clear: true });
    for (const dx of [-0.5, 0.5]) for (const up of [0, 1]) expect(inRing(town.ring, { x: x + dx * BAKER.w, y: y - up * BAKER.h })).toBe(true);
  });
});

describe('Old Quill', () => {
  it.each(MAPS)('covers no square on map %i, whatever is built, and sits inside its walls', (n) => {
    const town = townOf(n);
    const { flag } = town;
    const pads = [hallPad(town), ...sitesOf(n).flatMap((s) => [0, 1, 2].map((level) => padFor(s, s === 'castle' ? Math.max(1, level) : level, town)))];
    expect(pads.filter((pad) => !clear(flag, square(pad)))).toEqual([]);
    for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) expect(inRing(town.ring, { x: flag.x + dx * flag.w, y: flag.y + dy * flag.h })).toBe(true);
    // The gate is in the south wall.
    expect(town.ring.b - (flag.y + flag.h / 2)).toBeGreaterThan(1.5);
  });

  it('is told from the squares and the start by the big button', () => {
    expect(nextAction(around({ hero: FLAG }))).toMatchObject({ kind: 'quest' });
    for (const site of sitesOf(1)) {
      const pad = padFor(site, 1, town);
      expect(nextAction(around({ hero: { x: pad.x, y: pad.y } })).kind).not.toBe('quest');
    }
    expect(nextAction(around({ hero: HOME })).kind).not.toBe('quest');
  });
});

describe('the big button', () => {
  it('chops a tree the goal asks for even with a full back', () => {
    expect(nextAction(around({ fullWood: true, carrying: 20, treeId: 'a', goalTreeId: 'b' }))).toEqual({ kind: 'chop', id: 'b' });
    expect(nextAction(around({ fullWood: true, carrying: 20, treeId: 'a' })).kind).toBe('full');
  });

  it('fights first, then pays, then stores', () => {
    const under = buildPlan(snap({ carryingWood: 2 }), 'farm');
    const hero = { x: HALL_PAD.x, y: HALL_PAD.y };
    expect(nextAction(around({ hero, trollInReach: true, under, carrying: 2 })).kind).toBe('fight');
    expect(nextAction(around({ hero, under, carrying: 2 })).kind).toBe('build');
    expect(nextAction(around({ hero, carrying: 2 })).kind).toBe('store');
    expect(nextAction(around({ hero })).kind).toBe('open');
  });

  it('goes on chopping on a square that nothing can be paid into', () => {
    const under = buildPlan(snap(), 'tower-0');
    expect(nextAction(around({ hero: siteAt('tower-0', town), under, treeId: 'g1-1' }))).toEqual({ kind: 'chop', id: 'g1-1' });
  });

  it('repairs the tower the hero stands at before the wall it stands on', () => {
    for (const [i, corner] of town.slots.entries()) {
      for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, -1.5]]) {
        const hero = { x: corner.x + dx, y: corner.y + dy };
        expect(nextAction(around({ hero, damaged: ['wall', `tower-${i}`] }))).toMatchObject({ kind: 'repair', target: `tower-${i}` });
        expect(nextAction(around({ hero, damaged: ['wall'] }))).toMatchObject({ kind: 'repair', target: 'wall' });
      }
    }
  });

  it('offers the friend, the farm and repairs beside the hero', () => {
    expect(nextAction(around({ hero: COURT_PADS[0], waiting: ['mira'] }))).toMatchObject({ kind: 'meet', who: 'mira' });
    expect(nextAction(around({ hero: PLOTS.farm, farmReady: true })).kind).toBe('collect');
    expect(nextAction(around({ hero: siteAt('tower-1', town), damaged: ['tower-1'] }))).toMatchObject({ kind: 'repair', target: 'tower-1' });
    expect(nextAction(around({ hero: { x: 45, y: 36.2 }, damaged: ['wall'] }))).toMatchObject({ kind: 'repair', target: 'wall' });
  });

  it('goes on digging with a full wood pile, and on chopping with a full coin pile', () => {
    expect(nextAction(around({ fullWood: true, carrying: 20, mineId: 'm', treeId: 'a' }))).toEqual({ kind: 'mine', id: 'm' });
    expect(nextAction(around({ fullCoins: true, carrying: 20, mineId: 'm', treeId: 'a' }))).toEqual({ kind: 'chop', id: 'a' });
    expect(nextAction(around({ fullCoins: true, carrying: 20, mineId: 'm' })).kind).toBe('full');
  });

  it('says so when the pile is full, and rests when nothing is near', () => {
    expect(nextAction(around({ carrying: 20, fullWood: true, treeId: 'g1-1' })).kind).toBe('full');
    expect(nextAction(around()).kind).toBe('idle');
  });
});
