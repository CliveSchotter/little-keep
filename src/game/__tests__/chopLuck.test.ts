import lines from '../../data/findLines.json';
import { FIND_VOICE } from '../../data/quillVoice';
import { CARD_NAME, FIND_COINS, WOOD_DIE, cardOf, chopRoll, creatureOf, jumpsOutAt, pineRolls, pineSurprises } from '../chopLuck';
import { forestOf } from '../forest';
import { makeFoe } from '../monsters';
import { raidsOut } from '../raids';

describe('the roll when a big pine falls', () => {
  it('has six sides: one creature, two of leaves, two of coins and one treasure', () => {
    const sides = (f: string) => WOOD_DIE.filter((s) => s === f).length;
    expect([sides('creature'), sides('nothing'), sides('coins'), sides('treasure')]).toEqual([1, 2, 2, 1]);
    expect(WOOD_DIE.map((f) => FIND_COINS[f])).toEqual([0, 0, 0, 5, 5, 15]);
  });

  it('starts a new game with coins, and is a fair die after that', () => {
    for (const r of [0, 0.5, 0.9999]) expect(WOOD_DIE[chopRoll(true, () => r)]).toBe('coins');
    expect([0, 0.2, 0.4, 0.6, 0.8, 0.9999].map((r) => chopRoll(false, () => r))).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('comes for one big pine in five, never in a raid, and always for the first', () => {
    const tries = Array.from({ length: 300 }, (_, i) => pineSurprises(false, false, () => i / 300));
    expect(tries.filter(Boolean)).toHaveLength(60);
    expect(pineSurprises(false, true, () => 0)).toBe(false);
    expect(pineSurprises(true, true, () => 0.99)).toBe(true);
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

  it('has a card for each side, by the kind that lives on the map', () => {
    expect(creatureOf(1)).toBe('troll');
    expect(WOOD_DIE.map((f) => cardOf(f, 1))).toEqual(['troll', 'leaves', 'leaves', 'coins', 'coins', 'treasure']);
    expect(cardOf('creature', 2)).toBe('goblin');
    for (const name of Object.values(CARD_NAME)) expect(name).not.toContain(' ');
  });

  // Quill counts the coins aloud. After a change here, record the clips again with scripts/build-quill-voice.py.
  it('is told aloud, with the right number of coins', () => {
    expect(Object.keys(FIND_VOICE).map((k) => (k === 'ask' ? 'find' : `find-${k}`)).sort()).toEqual(Object.keys(lines).sort());
    expect([FIND_COINS.coins, FIND_COINS.treasure]).toEqual([5, 15]);
    expect(lines['find-coins']).toContain('Five');
    expect(lines['find-treasure']).toContain('Fifteen');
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
