/** What a roll of Old Quill's twenty-sided die does to a side quest. No roll can lose it. */
export type Luck = 'twist' | 'help' | 'great';

export const DIE_SIDES = 20;

export function rollDie(rand: () => number = Math.random): number {
  return 1 + Math.min(DIE_SIDES - 1, Math.floor(rand() * DIE_SIDES));
}

export function luckOf(roll: number): Luck {
  return roll <= 5 ? 'twist' : roll <= 15 ? 'help' : 'great';
}
