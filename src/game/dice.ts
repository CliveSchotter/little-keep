import { luckOf, rollDie, type Luck } from './luck';

export type Rand = () => number;

/** The six-sided dice that say how hard something hits or how much it heals. */
export function rollSix(rand: Rand = Math.random): number {
  return 1 + Math.min(5, Math.floor(rand() * 6));
}

/**
 * One throw: Old Quill's twenty-sided die for luck, and a handful of six-sided dice that are added up.
 * Bad luck takes one of the six-sided dice away, good luck adds one, and a 20 counts everything twice.
 */
export type Toss = {
  /** What the luck die shows, 1 to 20. */
  roll: number;
  luck: Luck;
  /** Every six-sided die on the table, in the order they were thrown. */
  dice: number[];
  /** What luck did to the last of them. */
  last: 'lost' | 'bonus' | null;
  /** Added for the hero's level. */
  plus: number;
  double: boolean;
  total: number;
};

export function toss(count: number, plus = 0, rand: Rand = Math.random): Toss {
  const roll = rollDie(rand);
  const luck = luckOf(roll);
  // The only die is never taken away, so a throw always does something.
  const last = luck === 'great' ? 'bonus' : luck === 'twist' && count > 1 ? 'lost' : null;
  const dice = Array.from({ length: count + (last === 'bonus' ? 1 : 0) }, () => rollSix(rand));
  const double = roll === 20;
  const sum = (last === 'lost' ? dice.slice(0, -1) : dice).reduce((a, b) => a + b, 0) + plus;
  return { roll, luck, dice, last, plus, double, total: double ? sum * 2 : sum };
}

/** Plain dice without luck, as a boss throws them. */
export function tossPlain(count: number, rand: Rand = Math.random): { dice: number[]; total: number } {
  const dice = Array.from({ length: count }, () => rollSix(rand));
  return { dice, total: dice.reduce((a, b) => a + b, 0) };
}

/** What luck did, in words. */
export function tossSays(t: Toss): string {
  if (t.double) return 'A 20! Everything counts double!';
  if (t.last === 'bonus') return 'Lucky! One more die.';
  if (t.last === 'lost') return 'Bad luck. One die rolls away.';
  return t.luck === 'twist' ? 'Not so lucky.' : 'A good roll.';
}
