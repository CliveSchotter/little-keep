/** What a hero can do on their turn in a dice fight. The attack is free and earns a spark, and spells cost sparks. */
export type MoveId = 'attack' | 'fire' | 'shield' | 'heal';

export type Move = {
  id: MoveId;
  name: string;
  /** Sparks it costs. */
  cost: number;
  /** Sparks it earns. */
  earns: number;
  /** Six-sided dice it throws. */
  dice: number;
  does: 'hit' | 'heal' | 'shield';
  /** Goes straight through stone skin, and breaks it. */
  magic: boolean;
  /** What it does, in a few words for its button. */
  text: string;
};

export const MOVES: Record<MoveId, Move> = {
  attack: { id: 'attack', name: 'Attack', cost: 0, earns: 1, dice: 2, does: 'hit', magic: false, text: '+1 spark' },
  fire: { id: 'fire', name: 'Fire Bolt', cost: 2, earns: 0, dice: 4, does: 'hit', magic: true, text: 'Breaks stone' },
  shield: { id: 'shield', name: 'Bubble', cost: 1, earns: 0, dice: 0, does: 'shield', magic: true, text: 'Stops one hit' },
  heal: { id: 'heal', name: 'Heal', cost: 2, earns: 0, dice: 3, does: 'heal', magic: true, text: 'More hearts' },
};
export const MOVE_LIST: Move[] = [MOVES.attack, MOVES.fire, MOVES.shield, MOVES.heal];

export const MAX_SPARKS = 4;

export function canCast(id: MoveId, sparks: number): boolean {
  return sparks >= MOVES[id].cost;
}

export function sparksAfter(id: MoveId, sparks: number): number {
  return Math.min(MAX_SPARKS, sparks - MOVES[id].cost + MOVES[id].earns);
}
