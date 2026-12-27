import { LEVELS } from '../../data/campaign';
import { NOTHING_BUILT, QUESTS } from '../../data/catalog';
import { TOWN_SITES, buildPlan, newOnMap, nextBuild, onMap, type BuildSite, type BuildSnap } from '../build';
import { clampToWalls } from '../combat';
import { collectYield } from '../economy';
import { siteAt } from '../pads';
import { pace, withBonus, woodHeals } from '../perks';
import { levelGoals, type ProgressSnap } from '../progress';
import { errandOf, type QuestSnap } from '../quests';
import { inRing, landData, landOf, townOf, type PlotId } from '../town';
import { towerTarget } from '../towers';
import { blocksOf } from '../terrain';

const MAPS = LEVELS.map((l) => l.n);

const snap = (over: Partial<BuildSnap> = {}): BuildSnap => ({
  buildingLevels: { ...NOTHING_BUILT, castle: 1 },
  towerLevels: [1, 1, 1, 1],
  resources: { food: 0, wood: 0, stars: 0, coins: 0 },
  carryingWood: 0,
  carryingCoins: 0,
  buildingFund: {},
  levelsSeen: 0,
  ...over,
});

describe('the growing town', () => {
  it('has another shape, name and look on every map, with its own gate and places', () => {
    expect(townOf(1).ring).toEqual({ l: 36.5, r: 63.5, t: 36.5, b: 63.5 });
    const all = (of: (n: number) => unknown) => new Set(MAPS.map((n) => JSON.stringify(of(n)))).size;
    expect(all((n) => landOf(n).ring)).toBe(MAPS.length);
    expect(all((n) => landOf(n).plots)).toBe(MAPS.length);
    expect(all((n) => landData(n).name)).toBe(MAPS.length);
    expect(all((n) => landData(n).look)).toBe(MAPS.length);
  });

  it('has a plot for whatever its map asks to build', () => {
    for (const level of LEVELS) for (const id of Object.keys(level.winBuildings ?? {}) as BuildSite[]) expect({ n: level.n, id, has: onMap(id, level.n) }).toEqual({ n: level.n, id, has: true });
  });

  it('brings something new to build on every map but the first and the one with the mill', () => {
    const without = LEVELS.filter((l) => !newOnMap(l.n)).map((l) => l.n);
    expect(without).toEqual([1, 9]);
  });

  it.each(MAPS)('has room inside the walls of map %i for each building and its square, clear of the others and of water and rocks', (n) => {
    const town = townOf(n);
    const sites = Object.entries(town.plots) as [PlotId, { x: number; y: number; w: number }][];
    for (const [site, { x, y, w }] of sites) {
      const corners = [inRing(town.ring, { x: x - w / 2, y: y - w / 2 }), inRing(town.ring, { x: x + w / 2, y: y + w / 2 }), inRing(town.ring, town.pads[site]!)];
      expect({ site, corners }).toEqual({ site, corners: [true, true, true] });
      for (const b of blocksOf(n)) expect({ site, in: Math.hypot((town.pads[site]!.x - b.x) / b.rx, (town.pads[site]!.y - b.y) / b.ry) < 1.2 }).toEqual({ site, in: false });
    }
    sites.forEach(([id, a], i) =>
      sites.slice(i + 1).forEach(([other, b]) => {
        const gap = (a.w + b.w) / 2;
        expect({ id, other, apart: Math.abs(a.x - b.x) >= gap - 0.01 || Math.abs(a.y - b.y) >= gap - 0.01 }).toEqual({ id, other, apart: true });
      })
    );
  });

  it('opens each building on its own map, and has plots only in the towns with room for it', () => {
    expect(onMap('bakery', 1)).toBe(false);
    expect(buildPlan(snap({ levelsSeen: 0 }), 'bakery').status).toBe('locked');
    expect(buildPlan(snap({ levelsSeen: 1 }), 'bakery').status).toBe('short');
    expect(nextBuild(snap({ levelsSeen: 1, buildingLevels: { ...NOTHING_BUILT, castle: 1, farm: 1, hut: 1 } }))?.site).toBe('bakery');
    expect(buildPlan(snap({ levelsSeen: 4 }), 'stable')).toMatchObject({ status: 'locked', lock: 'Level 6' });
    expect([onMap('stable', 5), onMap('stable', 6), onMap('stable', 9)]).toEqual([false, true, false]);
  });

  it('stops trolls at the walls where they stand now', () => {
    const { ring } = townOf(4);
    const walls = [10, 10, 10, 10];
    expect(clampToWalls(50, ring.t - 1, 50, ring.t + 1, walls, 1, ring)).toMatchObject({ y: ring.t - 0.6, hit: { kind: 'wall', i: 0 } });
    expect(clampToWalls(ring.l - 1, 50, ring.l + 1, 50, walls, 1, ring)).toMatchObject({ x: ring.l - 0.6, hit: { kind: 'wall', i: 1 } });
    expect(siteAt('tower-3', townOf(4))).toMatchObject({ x: ring.r, y: ring.b });
  });

  it('leaves the middle of the walls to the heroes until the towers grow', () => {
    const troll = (x: number, y: number) => ({ id: 'a', x, y, hp: 3, max: 3, coins: 8, nextBash: 0 });
    for (const n of MAPS) {
      const { ring, slots } = townOf(n);
      const middles = [troll((ring.l + ring.r) / 2, ring.t), troll((ring.l + ring.r) / 2, ring.b), troll(ring.l, (ring.t + ring.b) / 2), troll(ring.r, (ring.t + ring.b) / 2)];
      for (const foe of middles) expect({ n, foe, hit: slots.some((s) => towerTarget(s, 1, 46, [foe])) }).toEqual({ n, foe, hit: false });
      expect(towerTarget(slots[0], 1, 46, [troll(ring.l + 5, ring.t - 5)])).not.toBeNull();
    }
  });

  it('gives each building something to do', () => {
    const built = (id: string) => ({ ...NOTHING_BUILT, castle: 1, [id]: 1 });
    expect(collectYield(built('bakery')).food).toBe(collectYield(NOTHING_BUILT).food + 5);
    expect(collectYield(built('cottage')).coins).toBe(1);
    expect(collectYield(built('inn'))).toMatchObject({ food: 11, coins: 1 });
    expect(woodHeals(built('mason'))).toBe(15);
    expect(pace(built('stable'))).toBeCloseTo(1.08);
    expect(withBonus(20, built('fountain'))).toBe(25);
    for (const site of TOWN_SITES) expect(buildPlan(snap({ levelsSeen: 9 }), site).gain).not.toBe('');
    expect(buildPlan(snap({ levelsSeen: 9 }), 'inn').gain).toBe('3 more food and 1 more coin each time you collect from the farm.');
  });
});

describe('the last errand of a map', () => {
  const quest = (over: Partial<QuestSnap> = {}): QuestSnap => ({
    resources: { food: 22, wood: 13, stars: 0, coins: 2 },
    carryingWood: 0,
    carryingCoins: 0,
    recruited: ['pip'],
    heroXp: {},
    questsDone: [],
    levelsSeen: 0,
    buildingLevels: { castle: 1 },
    ...over,
  });
  const left = (n: number, over: Partial<ProgressSnap> = {}) =>
    levelGoals(LEVELS[n - 1], {
      questsDone: [],
      recruited: ['pip'],
      buildingLevels: { ...NOTHING_BUILT, castle: 1, lookout: 4 },
      levelsSeen: n - 1,
      raidsShooed: 2,
      spotStage: 0,
      revealedMines: [],
      ...over,
    }).filter((g) => !g.done);

  it('leads to the flag once the towers stand', () => {
    expect(errandOf(quest(), left(1))).toMatchObject({ title: 'Help the Baker', at: landOf(1).flag });
    expect(errandOf(quest(), left(1, { buildingLevels: { ...NOTHING_BUILT, castle: 1, lookout: 3 } }))).toBeNull();
  });

  it('says what is missing while the quest or the friend costs too much', () => {
    const poor = errandOf(quest({ resources: { food: 22, wood: 3, stars: 0, coins: 0 } }), left(1));
    expect(poor?.at).toBeUndefined();
    expect(poor?.hint).toContain('7 more wood');
    const blink = left(7, { spotStage: 2, revealedMines: ['gold'], buildingLevels: { ...NOTHING_BUILT, castle: 1, lookout: 4, fountain: 1 } });
    expect(errandOf(quest({ levelsSeen: 6 }), blink)?.hint).toBe('Blink will join for 8 more food and 27 more wood and 2 more stars in the Storage Hall.');
    const rich = { food: 90, wood: 90, stars: 9, coins: 9 };
    expect(errandOf(quest({ levelsSeen: 6, resources: rich }), blink)?.at).toBe(landOf(7).court[1]);
  });

  it('is a side quest first, whatever else is left', () => {
    for (const n of [2, 3, 4]) expect(errandOf(quest({ levelsSeen: n - 1 }), left(n))).toMatchObject({ title: QUESTS.find((q) => q.id === LEVELS[n - 1].winQuests[0])?.name, at: landOf(n).flag, first: true });
  });
});
