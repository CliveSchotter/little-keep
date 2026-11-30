import { canAfford, gain, pay, scaleCost } from '../economy';
import type { Resources } from '../../data/types';

const start: Resources = { food: 10, wood: 8, stars: 2, coins: 5 };

describe('economy', () => {
  it('canAfford is true when every listed cost is covered', () => {
    expect(canAfford(start, { wood: 8, coins: 5 })).toBe(true);
    expect(canAfford(start, { wood: 9 })).toBe(false);
    expect(canAfford(start, {})).toBe(true);
  });

  it('pay subtracts only the listed resources and leaves the rest alone', () => {
    expect(pay(start, { wood: 3, coins: 1 })).toEqual({
      food: 10,
      wood: 5,
      stars: 2,
      coins: 4,
    });
    expect(start.wood).toBe(8);
  });

  it('gain adds only the listed resources', () => {
    expect(gain(start, { food: 2, stars: 1 })).toEqual({
      food: 12,
      wood: 8,
      stars: 3,
      coins: 5,
    });
  });

  it('scaleCost stays at the base on level 1 and rises on later levels', () => {
    const base = { wood: 10, coins: 4 };
    expect(scaleCost(base, 1)).toEqual({ wood: 10, coins: 4 });
    // factor = 1 + 0.55 = 1.55 → ceil(15.5)=16, ceil(6.2)=7
    expect(scaleCost(base, 2)).toEqual({ wood: 16, coins: 7 });
  });

  it('scaleCost applies a discount and never scales below 0.5×', () => {
    const base = { wood: 10 };
    // factor = 1 + 0.55 - 0.2 = 1.35 → 14
    expect(scaleCost(base, 2, 0.2)).toEqual({ wood: 14 });
    // factor would be 1 - 1 = 0, clamped to 0.5
    expect(scaleCost(base, 1, 1)).toEqual({ wood: 5 });
  });
});
