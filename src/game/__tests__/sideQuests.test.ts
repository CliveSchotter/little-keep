import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { burst, locksLeft, makeBoard, movesFor, movesOf, runsOf, settle, shuffle, swap, type Board } from '../jewels';
import { DIE_SIDES, luckOf, rollDie, type Luck } from '../luck';
import { isFree, readPile, roomFor, SIDE, slide, solvePile } from '../rockSlide';
import { makeRaid, stepRaid, tapHole, upIn, type Raid } from '../strawThieves';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);
const LUCKS: Luck[] = ['twist', 'help', 'great'];
type RulesOf<K> = Extract<MiniGame, { kind: K }>['rules'];
const rulesOf = <K extends MiniGame['kind']>(kind: K) => Object.values(MINI_GAMES).find((g) => g.kind === kind)!.rules as RulesOf<K>;

it('the die has twenty sides, and only a low roll is a twist', () => {
  expect([rollDie(() => 0), rollDie(() => 0.9999), rollDie(() => 1)]).toEqual([1, DIE_SIDES, DIE_SIDES]);
  expect([1, 5, 6, 15, 16, 20].map(luckOf)).toEqual(['twist', 'twist', 'help', 'help', 'great', 'great']);
});

describe('the jewels', () => {
  const rules = rulesOf('jewels');
  /** A board from letters, with no locks. */
  const boardOf = (...rows: string[]): Board => ({
    cols: rows[0].length,
    rows: rows.length,
    kinds: 5,
    cells: [...rows.join('')].map((c, id) => ({ id, kind: c.charCodeAt(0) - 97 })),
    locks: [...rows.join('')].map(() => false),
    nextId: 100,
  });

  it('start with nothing lined up and something to do', () => {
    for (const seed of SEEDS) {
      const board = makeBoard(rules, seeded(seed));
      expect(runsOf(board)).toEqual([]);
      expect(movesOf(board).length).toBeGreaterThan(0);
      expect(locksLeft(board)).toBe(rules.gate.join('').split('x').length - 1);
    }
  });

  it('break the locks behind them, and fall down', () => {
    const board = { ...boardOf('abc', 'ddd', 'bca'), locks: [true, false, false, true, true, false, false, false, false] };
    const hit = burst(board);
    expect(hit).toMatchObject({ gone: [3, 4, 5], broken: [3, 4], stars: [] });
    const next = settle(board, hit, seeded(3));
    expect(next.cells.slice(3).map((j) => j.id)).toEqual([0, 1, 2, 6, 7, 8]);
    expect(locksLeft(next)).toBe(1);
  });

  it('make a star out of four, which clears its row and column later', () => {
    const board = boardOf('aaaa', 'bcdb', 'cdbc');
    const hit = burst(board, [1]);
    expect(hit.stars).toEqual([1]);
    const next = settle(board, hit, seeded(1));
    expect(next.cells[1]).toMatchObject({ kind: 0, star: true });

    const starry = boardOf('abcd', 'aeeb', 'acdc');
    starry.cells[4].star = true;
    expect(burst(starry).gone.sort((a, b) => a - b)).toEqual([0, 4, 5, 6, 7, 8]);
  });

  it('keep the locks when they are mixed up again', () => {
    const board = makeBoard(rules, seeded(2));
    expect(shuffle(board, seeded(9)).locks).toEqual(board.locks);
  });

  /** Goes for locks when it sees one and anything else otherwise, like a player who has read the rules. */
  function movesNeeded(seed: number): number {
    const rand = seeded(seed);
    let board = makeBoard(rules, rand);
    let moves = 0;
    while (locksLeft(board) && moves < 80) {
      const all = movesOf(board);
      if (!all.length) {
        board = shuffle(board, rand);
        continue;
      }
      const best = all
        .map(([a, b]) => ({ move: [a, b] as [number, number], worth: burst(swap(board, a, b), [a, b]).broken.length + rand() / 2 }))
        .reduce((p, q) => (q.worth > p.worth ? q : p)).move;
      board = swap(board, ...best);
      moves += 1;
      for (let hit = burst(board, best); hit.gone.length; hit = burst(board)) board = settle(board, hit, rand);
    }
    return moves;
  }

  it('are a fair fight at first, and get easier after a lost try', () => {
    const needed = SEEDS.map(movesNeeded);
    const share = (luck: Luck, losses: number) => needed.filter((n) => n <= movesFor(rules, luck, losses)).length / needed.length;
    expect(share('twist', 0)).toBeGreaterThan(0.2);
    expect(share('help', 0)).toBeGreaterThan(0.5);
    expect(share('help', 0)).toBeLessThan(0.95);
    expect(share('twist', 5)).toBeGreaterThan(0.95);
  });
});

describe('the straw thieves', () => {
  const rules = rulesOf('thieves');
  /** Taps every troll `late` seconds after it comes up, and never a carrot. */
  const play = (seed: number, luck: Luck, losses: number, late: number) => {
    let raid = makeRaid(rules, luck, losses, seeded(seed));
    let nextTap = 0;
    while (raid.status === 'running') {
      raid = stepRaid(raid, 1 / 60);
      if (raid.seconds < nextTap) continue;
      const hole = Array.from({ length: rules.holes }, (_, i) => i).find((i) => {
        const pop = upIn(raid, i);
        return pop && pop.kind !== 'carrot' && raid.seconds - pop.at >= late;
      });
      if (hole === undefined) continue;
      raid = tapHole(raid, hole);
      nextTap = raid.seconds + 0.25;
    }
    return raid;
  };

  it('can always be kept away by quick taps, even after a bad roll', () => {
    for (const seed of SEEDS) expect(play(seed, 'twist', 0, 0.5).status).toBe('won');
  });

  it('win against slow taps until lost tries have slowed them down', () => {
    const share = (losses: number) => SEEDS.filter((seed) => play(seed, 'help', losses, 1.15).status === 'won').length / SEEDS.length;
    expect(share(0)).toBeLessThan(0.2);
    expect(share(5)).toBeGreaterThan(0.95);
  });

  it('take a bundle for a squashed carrot, and need two taps with a pot on', () => {
    const raid: Raid = {
      ...makeRaid(rules, 'help', 0, seeded(1)),
      seconds: 1.1,
      pops: [
        { id: 0, hole: 0, kind: 'carrot', at: 1, up: 1 },
        { id: 1, hole: 1, kind: 'pot', at: 1, up: 1 },
      ],
    };
    expect(tapHole(raid, 0).straw).toBe(raid.straw - 1);
    expect(tapHole(raid, 5)).toBe(raid);
    const bare = tapHole(raid, 1);
    expect(bare).toMatchObject({ shooed: 0, straw: raid.straw });
    expect(tapHole(bare, 1).shooed).toBe(1);
  });

  it('never share a hole', () => {
    for (const seed of SEEDS) {
      const { pops } = makeRaid(rules, 'great', 0, seeded(seed));
      for (const p of pops) expect(pops.some((o) => o.id < p.id && o.hole === p.hole && o.at + o.up > p.at)).toBe(false);
    }
  });
});

describe('the dragon stone', () => {
  const rules = rulesOf('slide');
  const freed = (map: string) => solvePile(readPile(map))!;

  it.each(rules.piles)('can be freed from %s', (map) => {
    const pile = readPile(map);
    expect(pile[0]).toMatchObject({ w: 1, h: 2 });
    for (const r of pile) expect([r.w, r.h].sort().join()).toMatch(/^1,[23]$/);
    expect(freed(map).length).toBeGreaterThanOrEqual(8);
    expect(freed(map).length).toBeLessThanOrEqual(12);
    expect(isFree(freed(map).reduce(slide, pile))).toBe(true);
  });

  it.each(rules.hardPiles)('takes longer from %s', (map) => {
    expect(freed(map).length).toBeGreaterThan(12);
    expect(freed(map).length).toBeLessThanOrEqual(17);
  });

  it('is held in by the rocks and the edges', () => {
    const pile = readPile('......BB...........A.....A..........');
    expect(roomFor(pile, 0)).toEqual([-1, 1]);
    expect(roomFor(pile, 1)).toEqual([0, 4]);
    expect(SIDE).toBe(6);
  });

  it('can still be freed after a rock is smashed', () => {
    for (const map of rules.piles) {
      const pile = readPile(map);
      for (let i = 1; i < pile.length; i++) expect(solvePile(pile.filter((_, n) => n !== i))).not.toBeNull();
    }
  });
});

it('every roll says what it does', () => {
  for (const game of Object.values(MINI_GAMES)) if (game.die) for (const luck of LUCKS) expect(game.die[luck].length).toBeGreaterThan(10);
});
