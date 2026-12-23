import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { luckOf, rollDie, type Luck } from '../luck';
import { MAX_SPARKS } from '../spells';
import { advice, blowBubble, canBubble, canHide, hide, rollOn, snapsOn, startSneak, stoneAt, trollBy, type Sneak } from '../tiptoe';

/** The same numbers every time, so a failure can be looked at. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const shows = (die: number) => () => (die - 0.5) / 6;
const { rules } = MINI_GAMES.tiptoe as Extract<MiniGame, { kind: 'tiptoe' }>;
const start = (luck: Luck = 'help', losses = 0) => startSneak(rules, luck, losses);

describe('sneaking past the trolls', () => {
  it('goes as far as the die shows, and a 6 finds a spark', () => {
    expect(rollOn(start(), shows(4))).toMatchObject({ how: 'on', spark: false, sneak: { at: 4, bush: 0, sparks: 1 } });
    expect(rollOn(start(), shows(6))).toMatchObject({ how: 'on', spark: true, sneak: { at: 6, sparks: 2 } });
    expect(rollOn({ ...start(), sparks: MAX_SPARKS }, shows(6))).toMatchObject({ spark: false, sneak: { sparks: MAX_SPARKS } });
  });

  it('runs back to the last bush on a snap, and the last snap wakes them', () => {
    const s = { ...start(), at: 9, bush: 5 };
    const once = rollOn(s, shows(1))!;
    expect(once).toMatchObject({ how: 'snap', sneak: { at: 5, hush: rules.snaps - 1, status: 'sneaking' } });
    const last = rollOn({ ...s, hush: 1 }, shows(1))!;
    expect(last.sneak.status).toBe('lost');
    expect(rollOn(last.sneak, shows(5))).toBeNull();
  });

  it('is riskier close to a troll', () => {
    const [troll] = rules.trolls;
    expect(trollBy(rules, troll - rules.near)).toBe(0);
    expect(trollBy(rules, troll - rules.near - 1)).toBeNull();
    expect(snapsOn({ ...start(), at: troll })).toEqual([1, 2]);
    expect(snapsOn(start())).toEqual([1]);
    expect(rollOn({ ...start(), at: troll }, shows(2))!.how).toBe('snap');
    expect(rollOn(start(), shows(2))!.how).toBe('on');
  });

  it('keeps your steps when you hide, as often as there are bushes', () => {
    expect(canHide(start())).toBe(false);
    const hid = hide({ ...start(), at: 7 });
    expect(hid).toMatchObject({ at: 7, bush: 7, hides: rules.hides - 1 });
    expect(hide(hid)).toBe(hid);
    expect(canHide({ ...hid, at: 9, hides: 0 })).toBe(false);
  });

  it('hushes one snap with a bubble, which costs a spark', () => {
    const s = blowBubble({ ...start(), at: 5 });
    expect(s).toMatchObject({ bubble: true, sparks: 0 });
    expect(canBubble({ ...s, sparks: 3 })).toBe(false);
    expect(rollOn(s, shows(1))).toMatchObject({ how: 'hushed', sneak: { at: 5, bubble: false, hush: rules.snaps } });
    expect(rollOn(s, shows(3))!.sneak.bubble).toBe(true);
  });

  it('is won on the scale, with no exact roll needed', () => {
    expect(rollOn({ ...start(), at: rules.steps - 2 }, shows(5))).toMatchObject({ sneak: { at: rules.steps, status: 'won' } });
  });

  it('gives more snaps after a lost try, up to a point', () => {
    expect([0, 1, 2, 3, 9].map((n) => start('help', n).hush)).toEqual([3, 4, 5, 5, 5]);
  });
});

describe('the path', () => {
  const spots = Array.from({ length: rules.steps + 1 }, (_, i) => stoneAt(rules, i));

  it('stays in the picture and never crosses itself', () => {
    spots.forEach((a, i) => {
      expect(Math.min(a.x, a.y)).toBeGreaterThan(0.05);
      expect(Math.max(a.x, a.y)).toBeLessThan(0.97);
      for (const b of spots.slice(i + 1)) expect(Math.hypot((a.x - b.x) * 390, (a.y - b.y) * 560)).toBeGreaterThan(30);
    });
  });

  it('has no gaps, and ends at the top', () => {
    spots.slice(1).forEach((a, i) => expect(Math.hypot((a.x - spots[i].x) * 390, (a.y - spots[i].y) * 560)).toBeLessThan(90));
    expect(Math.min(...spots.map((s) => s.y))).toBe(spots[rules.steps].y);
  });
});

describe('how hard it is', () => {
  /** Plays to the end, and tells whether it was won. */
  const play = (does: (s: Sneak, rand: () => number) => 'roll' | 'hide' | 'bubble', seed: number, losses = 0) => {
    const rand = seeded(seed * 7919 + 13);
    for (let i = 0; i < 8; i++) rand();
    let s = startSneak(rules, luckOf(rollDie(rand)), losses);
    for (let i = 0; i < 1000 && s.status === 'sneaking'; i++) {
      const what = does(s, rand);
      s = what === 'hide' && canHide(s) ? hide(s) : what === 'bubble' && canBubble(s) ? blowBubble(s) : rollOn(s, rand)!.sneak;
    }
    expect(s.status).not.toBe('sneaking');
    return s.status === 'won';
  };
  const share = (does: Parameters<typeof play>[0], losses = 0) => Array.from({ length: 2000 }, (_, i) => play(does, i, losses)).filter(Boolean).length / 2000;

  it('rewards somebody who follows the hints', () => {
    const wise = share(advice);
    expect(wise).toBeGreaterThan(0.7);
    expect(wise).toBeLessThan(0.88);
  });

  it('is mostly lost by somebody who never hides', () => {
    expect(share(() => 'roll')).toBeLessThan(0.4);
  });

  it('gets easier after lost tries', () => {
    expect(share(advice, 2)).toBeGreaterThan(0.88);
  });
});
