import { LEVELS } from '../../data/campaign';
import { NOTHING_BUILT } from '../../data/catalog';
import { buildPlan, type BuildSnap } from '../build';
import { SAY_MAX, TEACH, nextForGoals, nowOf, type GuideSnap } from '../guide';
import { MONSTERS } from '../monsters';
import { hallPad } from '../pads';
import { landOf, townOf } from '../town';

const HALL_PAD = hallPad(landOf(1));
const FLAG = landOf(1).flag;


const state = (more: Partial<BuildSnap> = {}): BuildSnap => ({
  buildingLevels: { ...NOTHING_BUILT, castle: 1 },
  towerLevels: [0, 0, 0, 0],
  fortLevel: 0,
  resources: { food: 0, wood: 0, coins: 0, stars: 0 },
  carryingWood: 0,
  carryingCoins: 0,
  buildingFund: {},
  levelsSeen: 0,
  ...more,
});
const pine = { x: 20, y: 20 };
const mine = { x: 60, y: 76 };
const snap = (more: Partial<GuideSnap> = {}): GuideSnap => ({
  act: { kind: 'idle' },
  teach: false,
  raid: null,
  broken: null,
  under: null,
  spot: null,
  hiddenGold: null,
  errand: null,
  plan: buildPlan(state(), 'tower-0'),
  town: townOf(1),
  raidsLeft: false,
  carrying: { wood: 0, coins: 0 },
  unloading: false,
  room: { wood: 20, coins: 20 },
  wood: 0,
  farm: true,
  pine,
  ...more,
});
const rich = { food: 99, wood: 99, coins: 99, stars: 9 };

describe('what to do now', () => {
  it('starts with how to walk, and then points at a tree', () => {
    expect(nowOf(snap({ teach: true })).say).toBe(TEACH);
    expect(nowOf(snap()).at).toBe(pine);
  });

  it('leads to coins, or home with a full pack', () => {
    const plan = buildPlan(state({ resources: { ...rich, coins: 0 } }), 'tower-0');
    expect(nowOf(snap({ plan, mine })).at).toBe(mine);
    expect(nowOf(snap({ plan })).at).toBe(pine);
    expect(nowOf(snap({ room: { wood: 0, coins: 20 } })).at).toEqual(HALL_PAD);
  });

  it('leads to the square when there is enough', () => {
    const now = nowOf(snap({ plan: buildPlan(state({ resources: rich }), 'tower-0') }));
    expect(now.at).toMatchObject({ x: townOf(1).slots[0].x, y: townOf(1).slots[0].y });
  });

  it('puts trolls first, then what is broken', () => {
    const broken = { what: 'tower' as const, at: { x: 36, y: 36 } };
    expect(nowOf(snap({ broken, wood: 5, raid: { name: 'Trolls', many: true, inCamp: true } })).at).toBeUndefined();
    expect(nowOf(snap({ broken, wood: 5 })).at).toBe(broken.at);
    expect(nowOf(snap({ broken, wood: 0 })).at).toBe(pine);
  });

  it('says which button starts a quest once the hero is there', () => {
    const errand = { title: 'Free Mira', cost: [], hint: '', at: FLAG, first: true };
    expect(nowOf(snap({ errand })).at).toBe(FLAG);
    expect(nowOf(snap({ errand, act: { kind: 'quest', at: FLAG } })).say).toContain('gold button');
  });

  it('sends wood on the back to the hall when a friend is paid from there', () => {
    const errand = { title: 'Invite Blink', hero: 'blink' as const, cost: [{ kind: 'wood' as const, have: 25, need: 40, paid: 0 }], hint: '' };
    expect(nowOf(snap({ errand })).at).toBe(pine);
    expect(nowOf(snap({ errand, carrying: { wood: 15, coins: 0 } })).at).toEqual(HALL_PAD);
  });

  it('never runs out of the strip', () => {
    const says = LEVELS.flatMap((l) => l.map.spot?.now ?? []);
    for (const { one, many } of Object.values(MONSTERS))
      for (const inCamp of [true, false]) says.push(nowOf(snap({ raid: { name: one, many: false, inCamp } })).say, nowOf(snap({ raid: { name: many, many: true, inCamp } })).say);
    for (const say of says) expect(say.length).toBeLessThanOrEqual(SAY_MAX);
  });
});

describe('what to build next', () => {
  const built = { ...NOTHING_BUILT, castle: 1, farm: 1, hut: 1, lookout: 4 };
  const four = { levelsSeen: 3, buildingLevels: built, towerLevels: [1, 1, 1, 1], fortLevel: 1 };

  it('goes for the goals of the map before anything else', () => {
    // The bakery is still an empty plot here.
    expect(nextForGoals(state(four), [])?.site).toBe('bakery');
    expect(nextForGoals(state(four), [{ id: 'castle' }, { id: 'wall' }])?.site).toBe('castle');
    expect(nextForGoals(state({ ...four, buildingLevels: { ...built, castle: 2 }, towerLevels: [2, 1, 2, 2] }), [{ id: 'wall' }])?.site).toBe('tower-1');
  });

  it('picks the corner closest to the hero', () => {
    const at = townOf(1).slots[3];
    expect(nextForGoals(state({ resources: rich }), [{ id: 'towers' }], townOf(1), at)?.site).toBe('tower-3');
  });

  it('takes the towers first when the hut waits for them', () => {
    const waits = state({ ...four, levelsSeen: 8, buildingLevels: { ...built, castle: 2 } });
    expect(nextForGoals(waits, [{ id: 'castle' }])?.site).toBe('tower-0');
  });

});
