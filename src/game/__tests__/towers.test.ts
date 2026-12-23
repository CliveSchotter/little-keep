import type { Foe } from '../combat';
import { ARROW_MS, TOWER_SHOT_MS, arrowHit, towerRange, landArrow, nextTowerShot, roundTower, towerTarget } from '../towers';
import { TOWER_SLOTS } from '../world';

const troll = (id: string, x: number, y: number, hp = 3): Foe => ({ id, x, y, hp, max: 3, coins: 8, nextBash: 0 });
const [first] = TOWER_SLOTS;
const near = troll('a', first.x + 5, first.y);
const all = [1, 1, 1, 1];

describe('tower archers', () => {
  it('aim only at trolls in range, from a tower that stands', () => {
    expect(towerTarget(first, 1, 36, [near])?.id).toBe('a');
    expect(towerTarget(first, 0, 36, [near])).toBeNull();
    expect(towerTarget(first, 1, 0, [near])).toBeNull();
    expect(towerTarget(first, 1, 36, [{ ...near, hp: 0 }])).toBeNull();
    expect(towerTarget(first, 1, 36, [troll('b', first.x + 9.2, first.y)])).toBeNull();
    expect(towerTarget(first, 2, 36, [troll('b', first.x + 9.2, first.y)])?.id).toBe('b');
  });

  it('reach a little further with every level, and never across the camp', () => {
    expect([1, 2, 3, 4].map((n) => towerRange(n))).toEqual([8.75, 9.5, 10.25, 11]);
    expect(towerRange(4, 2.25)).toBeLessThan((TOWER_SLOTS[1].x - TOWER_SLOTS[0].x) / 2);
  });

  it('hit harder from a better tower', () => {
    const shot = { ...nextTowerShot(TOWER_SLOTS, -1, all, all, [near], 0)!, level: 3 };
    expect(arrowHit(1)).toBe(1);
    expect(landArrow([near], shot).foes[0].hp).toBe(1.5);
  });

  it('take turns when more than one can shoot', () => {
    const foes = TOWER_SLOTS.map((s) => troll(`t${s.i}`, s.x, s.y));
    let last = -1;
    const order = Array.from({ length: 5 }, () => (last = nextTowerShot(TOWER_SLOTS, last, all, all, foes, 0)!.tower));
    expect(order).toEqual([0, 1, 2, 3, 0]);
    expect(nextTowerShot(TOWER_SLOTS, 0, all, all, [near], 0)?.tower).toBe(0);
    expect(nextTowerShot(TOWER_SLOTS, 0, all, all, [], 0)).toBeNull();
  });

  it('work for any towers, wherever they stand and whatever their numbers', () => {
    const slots = [{ i: 7, x: 10, y: 10 }, { i: 4, x: 80, y: 80 }];
    const levels = [1, 1, 1, 1, 3, 0, 0, 2];
    const hps = [36, 36, 36, 36, 36, 36, 36, 36];
    const foes = [troll('a', 12, 10), troll('b', 82, 80)];
    const one = nextTowerShot(slots, -1, levels, hps, foes, 0)!;
    expect(one).toMatchObject({ tower: 7, from: { x: 10, y: 10 }, level: 2, foe: 'a' });
    const two = nextTowerShot(slots, one.tower, levels, hps, foes, 0)!;
    expect(two).toMatchObject({ tower: 4, from: { x: 80, y: 80 }, level: 3, foe: 'b' });
    expect(nextTowerShot(slots, two.tower, levels, hps, foes, 0)!.tower).toBe(7);
  });

  it('hurt the troll when the arrow lands, before the next one leaves', () => {
    const shot = nextTowerShot(TOWER_SLOTS, -1, all, all, [near], 1000)!;
    expect(shot.lands).toBe(1000 + ARROW_MS);
    expect(ARROW_MS).toBeLessThan(TOWER_SHOT_MS);
    const hit = landArrow([near, troll('b', 50, 50)], shot);
    expect(hit.foes.map((f) => f.hp)).toEqual([2, 3]);
    expect(hit.shooed).toBeNull();
    expect(landArrow([{ ...near, hp: 1 }], shot).shooed?.id).toBe('a');
  });

  it('count a troll once if a hero shoos it while the arrow is in the air', () => {
    const shot = nextTowerShot(TOWER_SLOTS, -1, all, all, [near], 0)!;
    expect(landArrow([{ ...near, hp: 0 }], shot).shooed).toBeNull();
    expect(landArrow([], shot)).toEqual({ foes: [], shooed: null });
  });
});

describe('trolls at a tower', () => {
  it('walk from behind it to the nearer side and stay there', () => {
    for (const from of [-2, 0, 2]) {
      let at = { x: first.x + from, y: first.y - 4.5 };
      let steps = 0;
      for (let next = roundTower(at, first, 0.1); next; next = roundTower(at, first, 0.1)) {
        at = next;
        steps += 1;
        expect(steps).toBeLessThan(100);
      }
      expect(Math.abs(at.x - first.x)).toBeGreaterThanOrEqual(3.6);
      expect(Math.sign(at.x - first.x)).toBe(from < 0 ? -1 : 1);
      expect(Math.hypot(at.x - first.x, at.y - first.y)).toBeCloseTo(4.5, 0);
    }
  });

  it('stay put in front of it or beside it', () => {
    expect(roundTower({ x: first.x, y: first.y + 4.4 }, first, 0.1)).toBeNull();
    expect(roundTower({ x: first.x - 4.4, y: first.y - 1 }, first, 0.1)).toBeNull();
  });
});
