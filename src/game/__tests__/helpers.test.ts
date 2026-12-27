import type { HeroId } from '../../data/types';
import { NOTHING_BUILT } from '../../data/catalog';
import type { Foe } from '../combat';
import { forestOf } from '../forest';
import { fetchSize, helperPost, helpersFor, hurtParts, makeHelper, mayFetch, mendSize, opensGate, stepHelpers, type Helper, type HelperDeed, type Scene } from '../helpers';
import { makeFoe } from '../monsters';
import { inWalls, townOf } from '../town';
import { GATE_W } from '../walls';

const town = townOf(7);
const woods = forestOf(7);
const scene = (over: Partial<Scene> = {}): Scene => ({
  town, wall: 2, foes: [], hurt: [], woods, chopped: {}, taken: null, seen: new Set(town.tiles), levelOf: () => 1, ...over,
});
const troll = (x: number, y: number, over: Partial<Foe> = {}): Foe => ({ ...makeFoe('troll', 7, `t${x}`, { x, y }), ...over });

/** Lets time pass, and does to the scene what the field would. */
function run(id: HeroId, start: Scene, seconds: number, from = helperPost(id, town)) {
  let helper: Helper = makeHelper(id, from);
  let now = 1000;
  let s = start;
  const deeds: HelperDeed[] = [];
  const path: { x: number; y: number }[] = [];
  for (let t = 0; t < seconds; t += 0.05) {
    now += 50;
    const out = stepHelpers([helper], s, now, 0.05);
    helper = out.helpers[0];
    path.push({ x: helper.x, y: helper.y });
    for (const d of out.deeds) if (d.kind === 'chop') s = { ...s, chopped: { ...s.chopped, [d.tree]: true } };
    deeds.push(...out.deeds);
  }
  return { helper, deeds, path };
}

describe('the heroes nobody plays', () => {
  it('are the rest of the party, and whoever is let go starts where the player stood', () => {
    expect(helpersFor([], ['pip'], 'pip', town)).toEqual([]);
    const first = helpersFor([], ['pip', 'mira', 'nana'], 'pip', town);
    expect(first.map((h) => h.id)).toEqual(['mira', 'nana']);
    const swapped = helpersFor(first, ['pip', 'mira', 'nana'], 'mira', town, { id: 'pip', x: 12, y: 13 });
    expect(swapped.map((h) => h.id)).toEqual(['pip', 'nana']);
    expect(swapped[0]).toMatchObject({ x: 12, y: 13 });
    expect(swapped[1]).toBe(first[1]);
  });

  it('wait at their posts when there is nothing to do', () => {
    for (const id of ['pip', 'mira', 'nana'] as const) {
      const { helper, deeds } = run(id, scene(), 1);
      expect(helper.doing).toBe('idle');
      expect(deeds).toEqual([]);
    }
  });

  it('Pip goes for trolls by the gate, but not for far ones or ones that guard the woods', () => {
    const post = helperPost('pip', town);
    expect(run('pip', scene({ foes: [troll(post.x + 8, post.y + 4)] }), 3).deeds[0]).toMatchObject({ kind: 'hit', by: 'pip' });
    expect(run('pip', scene({ foes: [troll(50, 8)] }), 3).deeds).toEqual([]);
    expect(run('pip', scene({ foes: [troll(post.x + 2, post.y, { still: true })] }), 3).deeds).toEqual([]);
  });

  it('Pip goes in through the gate, not through the wall', () => {
    const { deeds, path } = run('pip', scene({ foes: [troll(34, 45)] }), 6);
    expect(deeds.length).toBeGreaterThan(0);
    const i = path.findIndex((p) => inWalls(town.ring, town.yards, p));
    expect(Math.abs(path[i].x - town.gate)).toBeLessThan(3);
    const { b } = town.ring;
    const GATE: [number, number] = [town.gate - GATE_W / 2, town.gate + GATE_W / 2];
    const at = (id: HeroId, y: number, doing: Helper['doing'] = 'walk') => opensGate({ ...makeHelper(id, { x: town.gate, y }), doing }, GATE, b);
    expect([at('pip', b + 1), at('pip', b + 4), at('pip', b, 'idle'), at('blink', b)]).toEqual([true, false, false, false]);
    expect(opensGate({ ...makeHelper('pip', helperPost('pip', town)), doing: 'walk' }, GATE, b)).toBe(false);
  });

  it('Mira covers the middle of every side from inside the wall', () => {
    const { l, r, t, b } = town.ring;
    for (const at of [[50, t - 1], [l - 1, 45], [r + 1, 45], [44, b + 1]]) {
      const { helper, deeds } = run('mira', scene({ foes: [troll(at[0], at[1])] }), 6);
      expect(deeds.some((d) => d.kind === 'hit')).toBe(true);
      expect(inWalls(town.ring, town.yards, helper)).toBe(true);
    }
  });

  it('Blink brings small pines home and leaves the player the big ones, the gold and the goal', () => {
    const { deeds } = run('blink', scene(), 40);
    const chops = deeds.filter((d) => d.kind === 'chop');
    const stored = deeds.filter((d) => d.kind === 'store');
    expect(stored.length).toBeGreaterThan(0);
    expect(stored[0]).toMatchObject({ wood: fetchSize(1) });
    expect(new Set(chops.map((d) => d.tree)).size).toBe(chops.length);
    for (const n of [1, 8, 10]) {
      const w = forestOf(n);
      const s = scene({ woods: w, town: townOf(n), seen: new Set(townOf(n).tiles) });
      const own = [...w.cover, ...w.mines.flatMap((m) => m.cover)];
      expect(own.some((id) => w.byId.get(id) && mayFetch(w.byId.get(id)!, s))).toBe(false);
    }
  });

  it('Blink has nothing to do once the pines near the camp are gone, and still brings the last logs', () => {
    const all = Object.fromEntries(woods.pines.map((p) => [p.id, true]));
    expect(run('blink', scene({ chopped: all }), 2)).toMatchObject({ helper: { doing: 'idle' }, deeds: [] });
    const few = { ...all };
    delete few[woods.pines.find((p) => mayFetch(p, scene()))!.id];
    const { deeds, helper } = run('blink', scene({ chopped: few }), 25);
    expect(deeds.map((d) => d.kind)).toEqual(['chop', 'store']);
    expect(helper).toMatchObject({ doing: 'idle', wood: 0 });
  });

  it('Nana finds every hurt part and mends it, but leaves broken ones until the raid is over', () => {
    const base = {
      buildingLevels: { ...NOTHING_BUILT, castle: 1, farm: 1, lookout: 4, wall: 1 },
      towerLevels: [1, 1, 1, 1],
      towerHp: [36, 36, 10, 36],
      buildingHp: { ...NOTHING_BUILT, castle: 56, farm: 5 },
      wallHp: [46, 0, 46, 46, 46],
    };
    const hurt = hurtParts(base, town);
    expect(hurt.map((h) => h.part)).toEqual([{ kind: 'wall', i: 1 }, { kind: 'tower', i: 2 }, { kind: 'building', id: 'farm' }]);
    const broken = hurt.slice(0, 1);
    expect(run('nana', scene({ hurt: broken, foes: [troll(10, 10)] }), 8).deeds).toEqual([]);
    expect(run('nana', scene({ hurt: broken }), 8).deeds[0]).toEqual({ kind: 'mend', part: { kind: 'wall', i: 1 }, hp: mendSize(1) });
  });

  it('get better at it with their level', () => {
    const hit = (level: number) => run('pip', scene({ foes: [troll(47, 66)], levelOf: () => level }), 0.5).deeds[0];
    expect(hit(10)).toMatchObject({ power: 0.95 });
    expect(hit(1)).toMatchObject({ power: 0.5 });
    expect(fetchSize(8)).toBeGreaterThan(fetchSize(1));
    expect(mendSize(10)).toBeGreaterThan(mendSize(1));
  });
});
