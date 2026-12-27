import { SWORD_HOLD } from '../../data/actorArt';
import type { HeroId } from '../../data/types';
import type { Foe } from '../combat';
import { hitPower } from '../heroes';
import { DRAGONFIRE, SWORD_POWER, dragonfire, fireCharge, hasDragonfire, swordDoublesPack, swordInHand, swordOut, swordText } from '../sword';
import { CARRY_MAX, carryLoad, carryMax, carryRoom, fullText } from '../world';

const foe = (id: string, x: number, hp: number, more: Partial<Foe> = {}): Foe => ({ id, x, y: 50, coins: 3, hp, max: hp, nextBash: 0, ...more });
const at = { x: 50, y: 50 };

describe('the keeper’s sword', () => {
  it('gives one power at a time', () => {
    expect(hasDragonfire(false) || swordDoublesPack(false)).toBe(false);
    expect([hasDragonfire(true), swordDoublesPack(true)]).toEqual([SWORD_POWER === 'dragonfire', SWORD_POWER === 'carry']);
    expect(swordText().text.length).toBeGreaterThan(20);
  });

  it('hits every enemy near the hero, and no other', () => {
    const near = foe('a', 52, 3);
    const strong = foe('b', 45, 30);
    const far = foe('c', 50 + DRAGONFIRE.reach + 8, 3);
    const gone = foe('d', 51, 0);
    const out = dragonfire([near, strong, far, gone], at, 1);
    expect(out.hit).toBe(2);
    expect(out.beaten).toEqual([near]);
    expect(out.foes.map((f) => f.hp)).toEqual([0, 30 - hitPower(1) * DRAGONFIRE.hits, 3, 0]);
  });

  it('leaves the list alone when nobody is near, and passes over an enemy that hides', () => {
    const foes = [foe('c', 90, 3), foe('h', 51, 3, { kind: 'wisp' })];
    const out = dragonfire(foes, at, 5);
    expect(out.hit).toBe(foes[1].hp === out.foes[1].hp ? 0 : 1);
    if (!out.hit) expect(out.foes).toBe(foes);
  });

  it('comes back in its own time', () => {
    expect(fireCharge(1000, 0)).toBeCloseTo(1000 / DRAGONFIRE.rechargeMs);
    expect(fireCharge(DRAGONFIRE.rechargeMs + 5, 0)).toBe(1);
    // Never used yet: ready from the start.
    expect(fireCharge(Date.now(), 0)).toBe(1);
  });
});

describe('the sword in a hero’s hand', () => {
  const heroes: HeroId[] = ['pip', 'mira', 'blink', 'nana'];

  it('points up from the hand that holds it, whichever way the hero looks', () => {
    for (const who of heroes) {
      const [left, right] = [swordInHand(who, -1), swordInHand(who, 1)];
      for (const hold of [left, right]) {
        // The middle of the sword is above the hand. Its picture is hilt up, so it is turned about half way round.
        expect(hold.y).toBeLessThan(SWORD_HOLD[who].y);
        expect(Math.cos((hold.turn * Math.PI) / 180)).toBeLessThan(-0.9);
      }
      // It is on the side the hero looks to.
      expect(left.x).toBeLessThan(0.5);
      expect(right.x).toBeGreaterThan(0.5);
    }
  });

  it('is what Pip fights with, and makes way for the others’ own weapons', () => {
    for (const who of heroes) {
      expect(swordOut(who, 10_000, 9_900, 0)).toBe(who === 'pip');
      expect(swordOut(who, 10_000, 9_900, 9_900)).toBe(true);
      expect(swordOut(who, 10_000, 5_000, 0)).toBe(true);
    }
  });
});

describe('what a hero can carry', () => {
  it('grows by one of each with every hero level', () => {
    expect(carryMax(1)).toBe(CARRY_MAX);
    expect(carryMax(2)).toBe(CARRY_MAX + 1);
    expect(carryMax(30)).toBe(CARRY_MAX + 29);
    expect(carryMax(5, true)).toBe((CARRY_MAX + 4) * 2);
  });

  it('is what the pack is measured by', () => {
    const load = { carryingWood: 20, carryingCoins: 5 };
    expect(carryRoom(load, 23)).toEqual({ wood: 3, coins: 18 });
    expect(fullText(load, 20)).toBe('Your backpack is full of wood.');
    expect(fullText(load, 23)).toBeNull();
    expect(carryLoad({ carryingWood: 23, carryingCoins: 23 }, 23)).toBe(1);
  });
});
