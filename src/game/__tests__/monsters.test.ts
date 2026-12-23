import type { Foe } from '../combat';
import { hitPower } from '../heroes';
import { MONSTERS, edgeDist, makeFoe, monsterHp, monsterOf, namesOf, raidParty, trollHp } from '../monsters';

const at = { x: 10, y: 10 };
const count = (party: string[]) => party.reduce<Record<string, number>>((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {});

describe('monsters', () => {
  it('get tougher from map to map, faster than heroes do', () => {
    expect([1, 2, 3, 4, 7, 10].map(trollHp)).toEqual([3, 4, 5, 5, 8, 10]);
    // About hero level 7 on map 4 and 12 on map 10.
    const hits = (hp: number, level: number) => Math.ceil(hp / hitPower(level));
    expect([hits(trollHp(1), 1), hits(trollHp(4), 7), hits(trollHp(10), 12)]).toEqual([3, 4, 5]);
    expect(monsterHp('giant', 4)).toBe(20);
    expect(monsterHp('goblin', 2)).toBe(2);
  });

  it('treats trolls from older saves as trolls', () => {
    const old: Foe = { id: 'w1-1-0', x: 10, y: 10, coins: 8, hp: 3, max: 3, nextBash: 0 };
    expect(monsterOf(old)).toBe(MONSTERS.troll);
    expect(makeFoe('troll', 1, 'w1-1-0', at)).toEqual(old);
    expect(monsterOf({ kind: 'dragon' as never })).toBe(MONSTERS.troll);
  });

  it('can be reached at their edge, so a giant is easier to hit', () => {
    expect(edgeDist({ x: 15, y: 10 }, makeFoe('troll', 4, 'a', at))).toBe(5);
    expect(edgeDist({ x: 15, y: 10 }, makeFoe('giant', 4, 'a', at))).toBeCloseTo(3.4);
  });

  it('come one kind after another', () => {
    expect([1, 2, 9].map((w) => count(raidParty(1, w, 2)))).toEqual([{ troll: 2 }, { troll: 3 }, { troll: 2 }]);
    expect(count(raidParty(2, 1, 2))).toEqual({ troll: 2 });
    expect(count(raidParty(2, 2, 2))).toEqual({ goblin: 2, troll: 2 });
    expect(count(raidParty(3, 3, 3)).giant).toBeUndefined();
    expect([1, 2, 3].map((w) => raidParty(4, w, 3).includes('giant'))).toEqual([false, false, true]);
    expect([1, 2, 3, 4].map((w) => raidParty(7, w, 4).includes('giant'))).toEqual([false, false, true, true]);
  });

  it('leave the last group to the boss, and bring a giant in every third patrol', () => {
    expect([1, 2, 3, 4, 5].map((w) => raidParty(9, w, 5, true).includes('giant'))).toEqual([false, false, true, true, false]);
    expect([4, 5, 6, 7, 8, 9].map((w) => raidParty(4, w, 3).includes('giant'))).toEqual([false, false, true, false, false, true]);
  });

  it('are named by the biggest one', () => {
    const party = raidParty(4, 3, 3).map((k, i) => makeFoe(k, 4, `${i}`, at));
    expect(namesOf(party)).toEqual({ name: 'A giant', many: false });
    expect(namesOf(party.filter((f) => f.kind !== 'giant'))).toEqual({ name: 'Trolls', many: true });
  });
});
