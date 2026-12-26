import { LEVELS } from '../../data/campaign';
import { BUILDINGS, NOTHING_BUILT, QUESTS } from '../../data/catalog';
import { CAMP_SITES, TOWN_SITES, buildPlan, newOnMap, nextBuild, onMap, type BuildSnap } from '../build';
import { clampToWalls } from '../combat';
import { collectYield } from '../economy';
import { padFor, siteAt } from '../pads';
import { pace, towerExtra, withBonus, woodHeals } from '../perks';
import { levelGoals, type ProgressSnap } from '../progress';
import { errandOf, type QuestSnap } from '../quests';
import { inRing, ringArea, townOf } from '../town';
import { towerTarget } from '../towers';
import { COURT_PADS, FLAG, OUTPOST_SLOTS, PLOTS } from '../world';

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
  it('starts as the first camp and never shrinks', () => {
    expect(townOf(1).ring).toEqual({ l: 36.5, r: 63.5, t: 36.5, b: 63.5 });
    for (let n = 2; n <= LEVELS.length; n++) expect(ringArea(n)).toBeGreaterThanOrEqual(ringArea(n - 1));
    expect(ringArea(4)).toBeGreaterThan(ringArea(1) * 2);
  });

  it('brings something new to build on every map but the first and the one with the mill', () => {
    const without = LEVELS.filter((l) => !newOnMap(l.n)).map((l) => l.n);
    expect(without).toEqual([1, 9]);
  });

  it('has room inside the walls for each building and its square by the time it opens', () => {
    for (const site of TOWN_SITES) {
      const from = BUILDINGS.find((b) => b.id === site)!.fromMap!;
      const { ring } = townOf(from);
      const { x, y, w } = PLOTS[site];
      expect(onMap(site, from)).toBe(true);
      expect([inRing(ring, { x: x - w / 2, y: y - w / 2 }), inRing(ring, { x: x + w / 2, y: y + w / 2 })]).toEqual([true, true]);
      expect(inRing(ring, padFor(site, 1, townOf(from)))).toBe(true);
    }
  });

  it('keeps every building clear of the others', () => {
    const sites = CAMP_SITES.map((s) => PLOTS[s as keyof typeof PLOTS]);
    sites.forEach((a, i) =>
      sites.slice(i + 1).forEach((b) => {
        const gap = (a.w + b.w) / 2;
        expect(Math.abs(a.x - b.x) >= gap || Math.abs(a.y - b.y) >= gap).toBe(true);
      })
    );
  });

  it('opens each building on its own map, and marks out only the next one early', () => {
    expect(onMap('bakery', 1)).toBe(false);
    expect(buildPlan(snap({ levelsSeen: 0 }), 'bakery').status).toBe('locked');
    expect(buildPlan(snap({ levelsSeen: 1 }), 'bakery').status).toBe('short');
    expect(nextBuild(snap({ levelsSeen: 1, buildingLevels: { ...NOTHING_BUILT, castle: 1, farm: 1, hut: 1 } }))?.site).toBe('bakery');
    expect(buildPlan(snap({ levelsSeen: 4 }), 'stable')).toMatchObject({ status: 'locked', lock: 'Level 6' });
    expect([onMap('stable', 5), onMap('fountain', 5)]).toEqual([true, false]);
  });

  it('stops trolls at the walls where they stand now', () => {
    const { ring } = townOf(4);
    const walls = [10, 10, 10, 10];
    expect(clampToWalls(50, 24, 50, 26, walls, 1, ring)).toMatchObject({ y: ring.t - 0.6, hit: { kind: 'wall', i: 0 } });
    expect(clampToWalls(27, 50, 28, 50, walls, 1, ring)).toMatchObject({ x: ring.l - 0.6, hit: { kind: 'wall', i: 1 } });
    expect(siteAt('tower-3', townOf(4))).toMatchObject({ x: ring.r, y: ring.b });
  });

  it('leaves the middle of the walls to the heroes, once they have moved out', () => {
    const { ring, slots } = townOf(4);
    const troll = (x: number, y: number) => ({ id: 'a', x, y, hp: 3, max: 3, coins: 8, nextBash: 0 });
    const best = towerExtra({ ...NOTHING_BUILT, archery: 3 });
    const middles = [troll((ring.l + ring.r) / 2, ring.t), troll((ring.l + ring.r) / 2, ring.b), troll(ring.l, (ring.t + ring.b) / 2), troll(ring.r, (ring.t + ring.b) / 2)];
    for (const foe of middles) expect([...slots, ...OUTPOST_SLOTS].some((s) => towerTarget(s, 4, 46, [foe], best))).toBe(false);
    expect(towerTarget(slots[0], 1, 46, [troll(ring.l + 5, ring.t - 5)])).not.toBeNull();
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
    expect(errandOf(quest(), left(1))).toMatchObject({ title: 'Help the Baker', at: FLAG });
    expect(errandOf(quest(), left(1, { buildingLevels: { ...NOTHING_BUILT, castle: 1, lookout: 3 } }))).toBeNull();
  });

  it('says what is missing while the quest or the friend costs too much', () => {
    const poor = errandOf(quest({ resources: { food: 22, wood: 3, stars: 0, coins: 0 } }), left(1));
    expect(poor?.at).toBeUndefined();
    expect(poor?.hint).toContain('7 more wood');
    const blink = left(7, { spotStage: 2, revealedMines: ['gold'] });
    expect(errandOf(quest({ levelsSeen: 6 }), blink)?.hint).toBe('Blink will join for 8 more food and 27 more wood and 2 more stars in the Storage Hall.');
    const rich = { food: 90, wood: 90, stars: 9, coins: 9 };
    expect(errandOf(quest({ levelsSeen: 6, resources: rich }), blink)?.at).toBe(COURT_PADS[1]);
  });

  it('is a side quest first, whatever else is left', () => {
    for (const n of [2, 3, 4]) expect(errandOf(quest({ levelsSeen: n - 1 }), left(n))).toMatchObject({ title: QUESTS.find((q) => q.id === LEVELS[n - 1].winQuests[0])?.name, at: FLAG, first: true });
  });
});
