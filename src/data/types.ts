export type ResourceKey = 'food' | 'wood' | 'stars' | 'coins';

/** Buildings of the growing town: each opens on its own map. */
export type TownBuildingId = 'bakery' | 'cottage' | 'mason' | 'stable' | 'fountain' | 'archery' | 'inn';
export type BuildingId = 'castle' | 'wall' | 'farm' | 'hut' | 'workshop' | 'lookout' | 'mill' | TownBuildingId;

export type HeroId = 'pip' | 'mira' | 'blink' | 'nana';

export type QuestId =
  | 'baker'
  | 'sled'
  | 'gate'
  | 'scarecrow'
  | 'stone'
  | 'golem'
  | 'tiptoe'
  | 'garden'
  | 'kitten'
  | 'woods'
  | 'lantern'
  | 'fair';

export interface Resources {
  food: number;
  wood: number;
  stars: number;
  coins: number;
}

export type Fund = { wood: number; coins: number };

export interface BuildingDef {
  id: BuildingId;
  name: string;
  blurb: string;
  emoji: string;
  maxLevel: number;
  unlockCastle: number;
  /** Map from which it can be built. */
  fromMap?: number;
  baseCost: Partial<Resources>;
  produces?: Partial<Pick<Resources, 'food' | 'wood' | 'coins'>>;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  /** Short race label shown in sheets / Friends (e.g. Wood Elf). */
  race: string;
  /** Class role for kids (e.g. Ranger). */
  role: string;
  blurb: string;
  /** One kid sentence when they join or stand on the lawn. */
  presence: string;
  emoji: string;
  power: number;
  recruitCost: Partial<Resources>;
  /** Map from which they wait on the lawn. */
  fromMap: number;
  /** Can't be invited: winning this quest is how they join. */
  heldBy?: QuestId;
}

export interface QuestDef {
  id: QuestId;
  name: string;
  blurb: string;
  emoji: string;
  powerNeeded: number;
  cost: Partial<Resources>;
  rewardStars: number;
  rewardFood?: number;
  rewardWood?: number;
  /** Map from which it is offered. */
  fromMap: number;
  /** Done out in the woods, at the map's spot, and not from a button. */
  onField?: boolean;
  /** Joins the party when it is won. */
  frees?: HeroId;
  /** What else winning is good for, in words. */
  prize?: string;
  /** How a level's goals ask for it. Its name, when left out. */
  goal?: { text: string; short: string };
  unlockCastle: number;
}

export interface GoalDef {
  id: string;
  label: string;
  check: (s: {
    castleLevel: number;
    heroes: HeroId[];
    questsDone: QuestId[];
    stars: number;
  }) => boolean;
}
