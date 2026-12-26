import { CHOP_RULES, chopRoll, creatureOf, findOf, findSays, jumpsOutAt, pineRolls, pineSurprises, treasureCoins } from '../chopLuck';
import { forestOf } from '../forest';
import { makeFoe } from '../monsters';
import { raidsOut } from '../raids';

describe('the roll when a big pine falls', () => {
  it('finds a creature, nothing or treasure', () => {
    const finds = Array.from({ length: 20 }, (_, i) => findOf(i + 1));
    expect(finds.filter((f) => f === 'creature')).toHaveLength(5);
    expect(finds.filter((f) => f === 'nothing')).toHaveLength(7);
    expect(finds.filter((f) => f === 'treasure')).toHaveLength(8);
    expect([5, 6, 12, 13].map(findOf)).toEqual(['creature', 'nothing', 'nothing', 'treasure']);
    expect([5, 12, 13, 19, 20].map(treasureCoins)).toEqual([0, 0, 5, 5, 15]);
  });

  it('starts a new game with treasure, and is a fair die after that', () => {
    for (const r of [0, 0.5, 0.9999]) expect(findOf(chopRoll(true, () => r))).toBe('treasure');
    expect(chopRoll(false, () => 0)).toBe(1);
    expect(chopRoll(false, () => 0.9999)).toBe(20);
  });

  it('comes for about one big pine in three, and always for the first', () => {
    const tries = Array.from({ length: 300 }, (_, i) => pineSurprises(false, () => i / 300));
    expect(tries.filter(Boolean)).toHaveLength(100);
    expect(pineSurprises(true, () => 0.99)).toBe(true);
  });

  it('is for big pines that hide nothing else', () => {
    for (let n = 1; n <= 10; n++) {
      const woods = forestOf(n);
      const rolling = woods.pines.filter((p) => pineRolls(p, woods));
      const hiding = [...woods.cover, ...woods.mines.flatMap((m) => m.cover)];
      expect(rolling.length).toBeGreaterThan(10);
      expect(rolling.every((p) => p.main && !hiding.includes(p.id))).toBe(true);
    }
  });

  it('says what it found, by the kind that lives on the map', () => {
    expect(creatureOf(1)).toBe('troll');
    expect(findSays(2, 1)).toBe('A troll! Fight!');
    expect(findSays(2, 2)).toBe('A goblin! Fight!');
    expect(findSays(9, 2)).toContain('leaves');
    expect(findSays(20, 2)).toContain('+15');
    expect(CHOP_RULES).toContain('13 or more');
  });

  it('puts a creature within reach of a hero who is near, and at the stump otherwise', () => {
    const near = jumpsOutAt({ x: 20, y: 20 }, { x: 25, y: 20 });
    expect(near.x).toBeCloseTo(22.4);
    expect(jumpsOutAt({ x: 20, y: 20 }, { x: 21, y: 20 })).toEqual({ x: 20, y: 20 });
    expect(jumpsOutAt({ x: 20, y: 20 }, { x: 60, y: 20 })).toEqual({ x: 20, y: 20 });
  });

  it('does not count a woken creature as a raid', () => {
    const foe = makeFoe('goblin', 3, 'wild-p0-1', { x: 10, y: 10 });
    expect(raidsOut([{ ...foe, wild: true }]).size).toBe(0);
  });
});
