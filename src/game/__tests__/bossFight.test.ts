import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { bossTurn, heroTurn, nextMove, startFight, type Fight } from '../bossFight';
import { toss } from '../dice';
import { luckOf, rollDie, type Luck } from '../luck';
import { canCast, MAX_SPARKS, MOVE_LIST, type MoveId } from '../spells';

/** The same numbers every time, so a failure can be looked at. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
/** Gives these numbers in turn. A die of `sides` shows `n` for (n - 0.5) / sides. */
const fixed = (...rolls: [n: number, sides: number][]) => {
  const left = rolls.map(([n, sides]) => (n - 0.5) / sides);
  return () => left.shift() ?? 0.5;
};
const SEEDS = Array.from({ length: 600 }, (_, i) => i * 7919 + 1);
const { rules } = MINI_GAMES.golem as Extract<MiniGame, { kind: 'boss' }>;
const alone = { friends: 0, plus: 0 };
const fresh = (over: Partial<Fight> = {}): Fight => ({ ...startFight(rules, 'help', 0, alone), ...over });

describe('a throw', () => {
  it('adds up the dice', () => {
    expect(toss(2, 1, fixed([10, 20], [3, 6], [5, 6]))).toMatchObject({ dice: [3, 5], last: null, total: 9 });
  });
  it('loses a die to bad luck, but never the only one', () => {
    expect(toss(2, 0, fixed([2, 20], [3, 6], [5, 6]))).toMatchObject({ luck: 'twist', dice: [3, 5], last: 'lost', total: 3 });
    expect(toss(1, 0, fixed([2, 20], [4, 6]))).toMatchObject({ dice: [4], last: null, total: 4 });
  });
  it('gains a die from great luck, and a 20 counts double', () => {
    expect(toss(2, 0, fixed([17, 20], [3, 6], [5, 6], [6, 6]))).toMatchObject({ last: 'bonus', total: 14, double: false });
    expect(toss(2, 0, fixed([20, 20], [3, 6], [5, 6], [6, 6]))).toMatchObject({ last: 'bonus', total: 28, double: true });
  });
});

describe('the fight', () => {
  it('pays for spells with sparks, and earns them by attacking', () => {
    expect(heroTurn(fresh({ sparks: 1 }), 'fire')).toBeNull();
    expect(heroTurn(fresh({ sparks: 2 }), 'fire')?.fight.sparks).toBe(0);
    expect(heroTurn(fresh({ sparks: 0 }), 'attack')?.fight.sparks).toBe(1);
    expect(heroTurn(fresh({ sparks: MAX_SPARKS }), 'attack')?.fight.sparks).toBe(MAX_SPARKS);
  });

  it('halves attacks on stone skin until it crumbles, and fire breaks it at once', () => {
    const hard = fresh({ skin: rules.skin });
    const hit = heroTurn(hard, 'attack', fixed([10, 20], [3, 6], [4, 6]))!;
    expect(hit).toMatchObject({ n: 4, softened: true, broke: false });
    expect(heroTurn(hit.fight, 'attack')).toMatchObject({ broke: true, fight: { skin: 0 } });
    expect(heroTurn(hard, 'fire', fixed([10, 20], [3, 6], [4, 6], [1, 6], [1, 6]))).toMatchObject({ n: 9, softened: false, broke: true, fight: { skin: 0 } });
  });

  it('stops one hit with a bubble, which stays up while no hit comes', () => {
    const up = heroTurn(fresh({ step: rules.order.indexOf('skin') }), 'shield')!.fight;
    const quiet = bossTurn(up);
    expect(quiet).toMatchObject({ n: 0, popped: false, fight: { bubble: true, skin: rules.skin } });
    expect(bossTurn(quiet.fight)).toMatchObject({ n: 0, popped: true, fight: { bubble: false, hearts: up.hearts } });
  });

  it('does what the boss showed, and nothing while it sleeps', () => {
    const f = startFight(rules, 'great', 0, alone);
    expect(nextMove(f)).toBeNull();
    const woke = bossTurn(f);
    expect(woke).toMatchObject({ move: null, n: 0 });
    expect(bossTurn(woke.fight).move).toBe(nextMove(woke.fight));
  });

  it('turns cross once, at half its grumps', () => {
    const turn = heroTurn(fresh({ grumps: Math.floor(rules.grumps / 2) + 1, step: 2 }), 'attack')!;
    expect(turn).toMatchObject({ turnedCross: true, fight: { cross: true, step: 0 } });
    expect(heroTurn(turn.fight, 'attack')?.turnedCross).toBe(false);
  });

  it('never gives more hearts than there is room for', () => {
    expect(heroTurn(fresh({ hearts: rules.hearts - 1 }), 'heal')).toMatchObject({ n: 1, fight: { hearts: rules.hearts } });
  });
});

/** Only ever attacks, as somebody who doesn't read would. */
const mash = (): MoveId => 'attack';
/** Taps whatever lights up. */
const wild = (f: Fight, rand: () => number): MoveId => {
  const can = MOVE_LIST.filter((m) => canCast(m.id, f.sparks));
  return can[Math.floor(rand() * can.length)].id;
};
/** Does what the hints say: a bubble before the big one, fire on stone skin, heal when low. */
const clever = (f: Fight): MoveId => {
  if (nextMove(f) === 'quake' && !f.bubble && canCast('shield', f.sparks)) return 'shield';
  if (f.hearts <= 12 && canCast('heal', f.sparks)) return 'heal';
  const order = f.cross ? rules.crossOrder : rules.order;
  const saving = order[(f.step + 1) % order.length] === 'quake' && f.sparks < 3;
  return !saving && canCast('fire', f.sparks) ? 'fire' : 'attack';
};

function play(seed: number, pick: (f: Fight, rand: () => number) => MoveId, losses = 0, party = alone, start?: Luck) {
  const rand = seeded(seed);
  let f = startFight(rules, start ?? luckOf(rollDie(rand)), losses, party);
  let turns = 0;
  while (f.status === 'fighting' && turns < 200) {
    turns += 1;
    f = heroTurn(f, pick(f, rand), rand)!.fight;
    if (f.status === 'fighting') f = bossTurn(f, rand).fight;
  }
  return { status: f.status, turns };
}
const wins = (...how: Parameters<typeof play> extends [number, ...infer R] ? R : never) =>
  SEEDS.filter((seed) => play(seed, ...how).status === 'won').length / SEEDS.length;

describe('how hard it is', () => {
  const pip = { friends: 0, plus: 0 };
  const party = { friends: 1, plus: 1 };

  it('usually lets a careful player win the first time, and not always', () => {
    if (process.env.SHOW) {
      const t = SEEDS.map((s) => play(s, clever, 0, party).turns).sort((a, b) => a - b);
      console.log(JSON.stringify({ alone: wins(clever, 0, pip), party: wins(clever, 0, party), twist: wins(clever, 0, party, 'twist'), mash: [0, 1, 2, 3, 4].map((l) => wins(mash, l, pip)), mashParty: [0, 2, 4].map((l) => wins(mash, l, party)), wild: [0, 1, 2, 3, 4].map((l) => wins(wild, l, pip)), turns: [t[60], t[300], t[540]] }));
    }
    expect(wins(clever, 0, party)).toBeGreaterThan(0.8);
    expect(wins(clever, 0, pip)).toBeGreaterThan(0.65);
    expect(wins(clever, 0, pip)).toBeLessThan(0.97);
  });

  it('can be won after any roll of the first die', () => {
    for (const luck of ['twist', 'help', 'great'] as const) expect(wins(clever, 0, pip, luck)).toBeGreaterThan(0.5);
  });

  it('is hard for somebody who only attacks, until it gets easier', () => {
    expect(wins(mash, 0, pip)).toBeLessThan(0.45);
    expect(wins(mash, rules.easier.times, pip)).toBeGreaterThan(0.8);
    expect(wins(wild, rules.easier.times, pip)).toBeGreaterThan(0.6);
  });

  it('takes a minute or two', () => {
    for (const seed of SEEDS) expect(play(seed, clever, 0, party).turns).toBeLessThan(30);
  });
});
