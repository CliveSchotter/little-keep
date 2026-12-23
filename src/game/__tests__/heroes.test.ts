import type { Foe } from '../combat';
import { MAX_HERO_LEVEL, SKILL_LEVELS, XP, heroPower, hitList, hitMs, hitPower, hurt, joinXp, levelOf, levelProgress, nextSkill, partyPower, shareXp, skillText, xpForLevel } from '../heroes';
import { BOSS_HP } from '../combat';
import { MONSTERS, trollHp } from '../monsters';

const TROLL_HP = trollHp(1);

const troll = (id: string, x: number, hp = TROLL_HP): Foe => ({ id, x, y: 0, coins: 8, hp, max: TROLL_HP, nextBash: 0 });

describe('hero levels', () => {
  it('start at 1, take more each time, and stop at the top', () => {
    expect(levelOf(undefined)).toBe(1);
    expect(levelOf(19)).toBe(1);
    expect(levelOf(20)).toBe(2);
    expect(levelOf(59)).toBe(2);
    expect(levelOf(60)).toBe(3);
    expect(levelOf(1e9)).toBe(MAX_HERO_LEVEL);
    expect(levelProgress(35)).toEqual({ level: 2, have: 15, need: 40 });
    expect(levelProgress(1e9)).toEqual({ level: MAX_HERO_LEVEL, have: 0, need: 0 });
  });

  it('every level hits harder, faster and adds power', () => {
    for (let n = 2; n <= MAX_HERO_LEVEL; n++) {
      expect(hitPower(n)).toBeGreaterThan(hitPower(n - 1));
      expect(hitMs(520, n)).toBeLessThan(hitMs(520, n - 1));
      expect(heroPower('pip', xpForLevel(n))).toBe(heroPower('pip', xpForLevel(n - 1)) + 2);
    }
    expect(partyPower(['pip', 'mira'], {})).toBe(26);
  });

  it('never leave a troll standing on a sliver of health', () => {
    for (let n = 1; n <= MAX_HERO_LEVEL; n++) {
      let foe = troll('boss', 0, BOSS_HP);
      for (let i = 0; i < Math.ceil(Math.round((BOSS_HP / hitPower(n)) * 1000) / 1000); i++) foe = hurt(foe, hitPower(n));
      expect(foe.hp).toBe(0);
    }
  });

  it('give the hero who did it everything and the rest half', () => {
    expect(shareXp(['pip', 'mira'], { pip: 18 }, MONSTERS.troll.xp, 'pip')).toEqual({
      heroXp: { pip: 22, mira: 2 },
      ups: [{ id: 'pip', level: 2 }],
    });
    expect(shareXp(['pip', 'mira'], {}, XP.quest).ups).toEqual([{ id: 'pip', level: 2 }, { id: 'mira', level: 2 }]);
  });

  it('let a new friend join one level behind the best', () => {
    expect(levelOf(joinXp(['pip'], {}))).toBe(1);
    expect(levelOf(joinXp(['pip', 'mira'], { pip: xpForLevel(7), mira: 0 }))).toBe(6);
  });
});

describe('skills', () => {
  it('come and grow at their levels, and run out', () => {
    expect(nextSkill('pip', 1)).toMatchObject({ level: SKILL_LEVELS[0], name: 'Big Sweep' });
    expect(nextSkill('pip', SKILL_LEVELS[0])?.level).toBe(SKILL_LEVELS[1]);
    expect(nextSkill('pip', MAX_HERO_LEVEL)).toBeNull();
    for (const id of ['pip', 'mira', 'blink', 'nana'] as const) {
      expect(new Set(SKILL_LEVELS.map((_, i) => skillText(id, i + 1).text)).size).toBe(SKILL_LEVELS.length);
    }
  });

  it('a sweep takes the nearest trolls in reach, and no shooed ones', () => {
    const foes = [troll('a', 1), troll('b', 3), troll('gone', 1, 0), troll('c', 2), troll('far', 9)];
    expect(hitList(foes, foes[0], { x: 0, y: 0 }, 4.4, 0)).toEqual(['a']);
    expect(hitList(foes, foes[0], { x: 0, y: 0 }, 4.4, 1)).toEqual(['a', 'c']);
    expect(hitList(foes, foes[0], { x: 0, y: 0 }, 4.4, 9)).toEqual(['a', 'c', 'b']);
  });
});
