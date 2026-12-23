import type { HeroId, QuestDef, QuestId, Resources } from '../data/types';
import type { CostLine } from './build';
import { partyPower, type HeroXp } from './heroes';
import { mapReached } from './progress';

export type QuestSnap = {
  resources: Resources;
  carryingWood: number;
  carryingCoins: number;
  recruited: HeroId[];
  heroXp: HeroXp;
  questsDone: QuestId[];
  levelsSeen: number;
  buildingLevels: { castle: number };
};

const KINDS = ['food', 'wood', 'coins'] as const;
const WHERE = {
  food: 'Tap the farm on Home for more food.',
  wood: 'Chop pines on Home for more wood.',
  coins: 'Shoo trolls on Home for more coins.',
} as const;

/** What a quest costs against what you have, counting what is on your back like everywhere else. */
export function questCost(s: Pick<QuestSnap, 'resources' | 'carryingWood' | 'carryingCoins'>, quest: QuestDef): CostLine[] {
  const back = { food: 0, wood: s.carryingWood, coins: s.carryingCoins };
  return KINDS.filter((kind) => quest.cost[kind]).map((kind) => ({
    kind,
    need: quest.cost[kind] ?? 0,
    paid: 0,
    have: s.resources[kind] + back[kind],
  }));
}

/** Why a quest can't start now and what to do about it, or null when it can. */
export function questBlock(s: QuestSnap, quest: QuestDef): string | null {
  if (s.questsDone.includes(quest.id)) return 'You already finished this one!';
  if (mapReached(s) < quest.fromMap) return 'That comes later in the story.';
  if (quest.onField) return 'This one is out in the woods. Follow the gold arrow on Home.';
  if (s.buildingLevels.castle < quest.unlockCastle) return `Grow the Camp Hut to level ${quest.unlockCastle} first.`;
  const short = questCost(s, quest).filter((l) => l.have < l.need);
  if (short.length) {
    const missing = short.map((l) => `${Math.ceil(l.need - l.have)} more ${l.kind}`).join(' and ');
    return `You need ${missing}. ${short.map((l) => WHERE[l.kind as keyof typeof WHERE]).join(' ')}`;
  }
  const power = partyPower(s.recruited, s.heroXp);
  if (power < quest.powerNeeded) return `Need ${quest.powerNeeded} power (you have ${power}). Recruit friends or level up!`;
  return null;
}
