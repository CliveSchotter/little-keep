import type { BossMoveId, BossRules } from '../data/miniGames';
import { toss, tossPlain, type Rand, type Toss } from './dice';
import { levelOf } from './heroes';
import type { Luck } from './luck';
import { gotPart, type Got } from './tries';
import { canCast, MAX_SPARKS, MOVES, sparksAfter, type MoveId } from './spells';

/**
 * A fight in turns. The boss shows what comes next, the player picks a move, dice are thrown, and then the boss does
 * what it showed. A boss isn't slain: its grumps are knocked out of it.
 */
export type Fight = {
  rules: BossRules;
  /** Grumps the boss has left, and had. */
  grumps: number;
  maxGrumps: number;
  hearts: number;
  maxHearts: number;
  sparks: number;
  /** Added to every throw, for the hero's level. */
  plus: number;
  /** The bubble is up and stops the next hit. */
  bubble: boolean;
  /** Hits that stone skin still softens. */
  skin: number;
  /** Turns the boss still sleeps through. */
  asleep: number;
  /** Below half its grumps it is cross, and its order of moves changes. */
  cross: boolean;
  /** How far it is in that order. */
  step: number;
  status: 'fighting' | 'won' | 'lost';
};

/** A hero's level helps a little: 1 more on every throw for each four levels, up to 3. */
export function levelPlus(xp: number | undefined): number {
  return Math.min(3, Math.floor(levelOf(xp) / 4));
}

export function startFight(rules: BossRules, luck: Luck, losses: number, party: { friends: number; plus: number }): Fight {
  const start = rules.luck[luck];
  // Every lost try leaves it less grumpy and the heroes braver, up to a point.
  const easier = Math.min(losses, rules.easier.times);
  const grumps = Math.round(rules.grumps * (1 - rules.easier.grumps * easier));
  const hearts = rules.hearts + rules.friend * party.friends + rules.easier.hearts * easier;
  return {
    rules,
    grumps,
    maxGrumps: grumps,
    hearts,
    maxHearts: hearts,
    sparks: Math.min(MAX_SPARKS, start.sparks),
    plus: party.plus,
    bubble: false,
    skin: start.skin ? rules.skin : 0,
    asleep: start.asleep,
    cross: false,
    step: 0,
    status: 'fighting',
  };
}

/** What the boss does after the player's move, or null while it sleeps. */
export function nextMove(f: Fight): BossMoveId | null {
  if (f.asleep > 0) return null;
  const order = f.cross ? f.rules.crossOrder : f.rules.order;
  return order[f.step % order.length];
}

export type HeroTurn = { fight: Fight; toss: Toss | null; /** Grumps knocked out, or hearts given back. */ n: number; softened: boolean; broke: boolean; turnedCross: boolean };

/** The player's half of a turn, or null when there are too few sparks. */
export function heroTurn(f: Fight, id: MoveId, rand: Rand = Math.random): HeroTurn | null {
  if (f.status !== 'fighting' || !canCast(id, f.sparks)) return null;
  const move = MOVES[id];
  const sparks = sparksAfter(id, f.sparks);
  const none = { toss: null, n: 0, softened: false, broke: false, turnedCross: false };
  if (move.does === 'shield') return { ...none, fight: { ...f, sparks, bubble: true } };
  const thrown = toss(move.dice, f.plus, rand);
  if (move.does === 'heal') {
    const hearts = Math.min(f.maxHearts, f.hearts + thrown.total);
    return { ...none, toss: thrown, n: hearts - f.hearts, fight: { ...f, sparks, hearts } };
  }
  const softened = f.skin > 0 && !move.magic;
  const n = softened ? Math.ceil(thrown.total / 2) : thrown.total;
  const grumps = Math.max(0, f.grumps - n);
  const turnedCross = !f.cross && grumps > 0 && grumps <= f.maxGrumps / 2;
  return {
    toss: thrown,
    n,
    softened,
    broke: f.skin > 0 && (move.magic || f.skin === 1),
    turnedCross,
    fight: {
      ...f,
      sparks,
      grumps,
      skin: move.magic ? 0 : Math.max(0, f.skin - 1),
      cross: f.cross || turnedCross,
      step: turnedCross ? 0 : f.step,
      status: grumps === 0 ? 'won' : 'fighting',
    },
  };
}

export type BossTurn = { fight: Fight; move: BossMoveId | null; dice: number[]; /** Hearts lost. */ n: number; popped: boolean };

/** The boss does what it showed. */
export function bossTurn(f: Fight, rand: Rand = Math.random): BossTurn {
  const id = nextMove(f);
  if (f.status !== 'fighting') return { fight: f, move: null, dice: [], n: 0, popped: false };
  if (!id) return { fight: { ...f, asleep: f.asleep - 1 }, move: null, dice: [], n: 0, popped: false };
  const after = { ...f, step: f.step + 1 };
  const count = f.rules.moves[id].dice;
  if (!count) return { fight: { ...after, skin: f.rules.skin }, move: id, dice: [], n: 0, popped: false };
  const { dice, total } = tossPlain(count, rand);
  if (f.bubble) return { fight: { ...after, bubble: false }, move: id, dice, n: 0, popped: true };
  const hearts = Math.max(0, f.hearts - total);
  return { fight: { ...after, hearts, status: hearts === 0 ? 'lost' : 'fighting' }, move: id, dice, n: f.hearts - hearts, popped: false };
}

/** Grumps knocked out. The boss has fewer after a lost try, so it is a share of what it had. */
export const fightGot = (f: Fight): Got => gotPart(f.maxGrumps - f.grumps, f.maxGrumps);
