import { HEROES, QUESTS } from '../data/catalog';
import type { HeroDef, HeroId, QuestDef, QuestId, Resources } from '../data/types';
import type { CostLine } from './build';
import { partyPower, type HeroXp } from './heroes';
import { currentLevel, mapReached, type LevelGoal } from './progress';
import { landOf } from './town';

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
export function questCost(s: Pick<QuestSnap, 'resources' | 'carryingWood' | 'carryingCoins'>, quest: { cost: Partial<Resources> }): CostLine[] {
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

/** Why a friend can't be invited yet, or null when they can. */
export function heldBlock(hero: HeroDef, questsDone: QuestId[]): string | null {
  if (!hero.heldBy || questsDone.includes(hero.heldBy)) return null;
  const quest = QUESTS.find((q) => q.id === hero.heldBy);
  return `${hero.name} needs your help first. Ask Old Quill, by the red flag on Home, about "${quest?.name}".`;
}

/** Where to go for a goal that is met by talking to somebody, and what to say about it. */
export type Errand = { title: string; hero?: HeroId; cost: CostLine[]; hint: string; /** Only when there is enough to go. */ at?: { x: number; y: number }; /** Goes before the map's other goals. */ first?: boolean };

/**
 * The quest or friend that is all a map still needs, once everything else is done.
 * Without this, Home would go on suggesting buildings while the map waits for a visit to the flag.
 */
export function errandOf(s: QuestSnap, left: LevelGoal[]): Errand | null {
  const { flag, court } = landOf(currentLevel(s).n);
  // A side quest that costs nothing can be played straight away, and its prize helps with the rest.
  const side = QUESTS.find((q) => !Object.keys(q.cost).length && left.some((g) => g.id === q.id));
  if (side && !questBlock(s, side)) {
    return { title: side.name, cost: [], hint: 'Old Quill has a side quest for you! Follow the arrow to the red flag.', at: flag, first: true };
  }
  const goal = left[0];
  if (!goal || left.some((g) => g.tab !== 'quests' && g.tab !== 'friends')) return null;
  const quest = QUESTS.find((q) => q.id === goal.id);
  if (quest) {
    const block = questBlock(s, quest);
    return {
      title: quest.name,
      cost: questCost(s, quest),
      hint: block ?? 'You have enough! Follow the arrow to the red flag and start the quest.',
      at: block ? undefined : flag,
    };
  }
  const hero = HEROES.find((h) => h.id === goal.id);
  const at = court.find((p) => p.id === goal.id);
  if (!hero || !at) return null;
  // Friends are paid from the hall only, so what is on your back doesn't count yet.
  const cost = questCost({ ...s, carryingWood: 0, carryingCoins: 0 }, { cost: hero.recruitCost });
  const short = cost.filter((l) => l.have < l.need).map((l) => `${Math.ceil(l.need - l.have)} more ${l.kind}`);
  const stars = (hero.recruitCost.stars ?? 0) - s.resources.stars;
  if (stars > 0) short.push(`${stars} more ${stars === 1 ? 'star' : 'stars'}`);
  return {
    title: `Invite ${hero.name}`,
    hero: hero.id,
    cost,
    hint: short.length
      ? `${hero.name} will join for ${short.join(' and ')} in the Storage Hall.`
      : `You have enough! Follow the arrow to ${hero.name}.`,
    at: short.length ? undefined : at,
  };
}
