import { NOTHING_BUILT } from '../../data/catalog';
import { inRing, townOf } from '../town';
import { nextAction, type Around } from '../action';
import { buildPlan, onMap, outpostIndex, type BuildSnap } from '../build';
import { ALL_SITES, HALL_PAD, nearHall, onPad, padFor, planUnder, siteAt, type Pad } from '../pads';
import { COURT_PADS, FLAG, HOME, PLOTS } from '../world';

const town = townOf(1);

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

  it.each([1, 2, 3, 4, 10])('never overlap each other on map %i, empty or built', (n) => {
    const town = townOf(n);
    for (const level of [0, 1]) {
      const pads = [HALL_PAD, ...ALL_SITES.filter((s) => onMap(s, n)).map((s) => padFor(s, s === 'castle' ? 1 : level, town))];
      pads.forEach((a, i) => pads.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
    }
  });

  it('never lie under a building, so the hero is not standing on the next one when it goes up', () => {
    // The towers at the mine have one level, so there is no next one.
    for (const site of ALL_SITES.filter((s) => outpostIndex(s) < 0)) {
      const at = siteAt(site, town);
      expect(onPad({ x: at.x, y: at.y }, padFor(site, 1, town))).toBe(false);
    }
  });

  it('leave the start, the friends and the flag clear', () => {
    for (const spot of [HOME, FLAG, ...COURT_PADS]) {
      for (const pad of [HALL_PAD, ...ALL_SITES.map((s) => padFor(s, 1, town))]) expect(onPad(spot, pad)).toBe(false);
    }
  });

  it('are found under the feet only while they are open', () => {
    const plans = (s: BuildSnap) => ALL_SITES.map((site) => buildPlan(s, site));
    expect(planUnder(PLOTS.farm, plans(snap()), town)?.site).toBe('farm');
    expect(planUnder(PLOTS.mill, plans(snap()), town)).toBeUndefined();
  });
});

it('keeps the square of the Storage Hall inside the wall of every map, above its gate, and lets the hero store from all of it', () => {
  const half = HALL_PAD.size / 2;
  for (let n = 1; n <= 10; n++) {
    for (const x of [-half, half]) for (const y of [-half, half]) expect(inRing(townOf(n).ring, { x: HALL_PAD.x + x, y: HALL_PAD.y + y })).toBe(true);
  }
  // The feet are 0.8 below the middle of the hero.
  for (const x of [-half, 0, half]) for (const y of [-half, 0, half]) expect(nearHall({ x: HALL_PAD.x + x, y: HALL_PAD.y + y - 0.8 })).toBe(true);
});

describe('Old Quill', () => {
  type Box = { x: number; y: number; w: number; h: number };
  const clear = (a: Box, b: Box) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
  const square = ({ x, y, size }: Pad): Box => ({ x, y, w: size, h: size });

  it.each(Array.from({ length: 10 }, (_, i) => i + 1))('covers no square on map %i, whatever is built, and sits inside its walls', (n) => {
    const town = townOf(n);
    const pads = [HALL_PAD, ...ALL_SITES.flatMap((s) => [0, 1, 2].map((level) => padFor(s, s === 'castle' ? Math.max(1, level) : level, town)))];
    expect(pads.filter((pad) => !clear(FLAG, square(pad)))).toEqual([]);
    for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) expect(inRing(town.ring, { x: FLAG.x + dx * FLAG.w, y: FLAG.y + dy * FLAG.h })).toBe(true);
    // The gate is in the south wall.
    expect(town.ring.b - (FLAG.y + FLAG.h / 2)).toBeGreaterThan(5);
  });

  it('is told from the squares and the start by the big button', () => {
    expect(nextAction(around({ hero: FLAG }))).toMatchObject({ kind: 'quest' });
    for (const site of ALL_SITES) {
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
    expect(nextAction(around({ hero: { x: 45, y: 36 }, damaged: ['wall'] }))).toMatchObject({ kind: 'repair', target: 'wall' });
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
