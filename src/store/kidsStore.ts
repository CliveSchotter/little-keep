import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { LEVELS } from '../data/campaign';
import { BUILDINGS, HEROES, NOTHING_BUILT, QUESTS } from '../data/catalog';
import type { BuildingId, Fund, HeroId, QuestId, Resources } from '../data/types';
import { MINI_GAMES } from '../data/miniGames';
import { MONSTERS, type MonsterKind } from '../game/monsters';
import { maxBuildingHp, maxTowerHp, maxWallEdgeHp, type BashHit, type Foe } from '../game/combat';
import { hydrateTowers, towerRanks, wallRankFrom } from '../game/keep';
import { openYards } from '../game/town';
import { WALL_NAMES, WALL_POWERS, fullWallHp, savedWallHp } from '../game/walls';
import { CAMP_MINE_ID, carryMax, carryRoom, FORT_NAMES, PAY_STEPS, startRevealed } from '../game/world';
import { buildPlan, outpostIndex, shortText, towerIndex, type BuildSite } from '../game/build';
import { campaignComplete, currentLevel, levelsCleared, mapReached, mapsWonByOldSave, type ProgressSnap } from '../game/progress';
import { emptySpotFund, firstStage, spotCost, spotOf, type SpotFund } from '../game/spots';
import { forestOf } from '../game/forest';
import { canAfford, collectYield, gain, pay } from '../game/economy';
import { heldBlock, questBlock } from '../game/quests';
import { withBonus, woodHeals } from '../game/perks';
import { applyRepair, repairParts, repairWood, type RepairTarget } from '../game/repair';
import type { SceneId } from '../game/scenes';
import { swordDoublesPack } from '../game/sword';
import { OLD_SAVE_MAP_XP, XP, joinXp, levelOf, shareXp, type HeroXp, type LevelUpNews } from '../game/heroes';

export type Payment = {
  ok: boolean;
  /** The square filled up and the building went up a level. */
  built: boolean;
  message: string;
  /** What went in, by where it came from. */
  back: Fund;
  hall: Fund;
};

export interface KidsState {
  playerName: string;
  started: boolean;
  resources: Resources;
  buildingLevels: Record<BuildingId, number>;
  recruited: HeroId[];
  questsDone: QuestId[];
  /** The best try at each mini game that can be lost, as a share of the way to its goal. A win is 1. */
  bestTries: Partial<Record<QuestId, number>>;
  lastMessage: string | null;
  /** Bumped by say() so the same message can show twice in a row. */
  messageAt: number;
  lastCollectAt: number;
  carryingWood: number;
  carryingCoins: number;
  buildingFund: Record<string, Fund>;
  towerLevels: number[];
  fortLevel: number;
  revealedCells: string[];
  towerCharge: number[];
  buildingHp: Record<BuildingId, number>;
  towerHp: number[];
  wallHp: number[];
  hordeWave: number;
  hordeLevelN: number;
  choppedTrees: string[];
  revealedMines: string[];
  /** Which watch towers stand at the camp's gold mine. */
  outposts: boolean[];
  /** Trolls on the field, saved so a reload doesn't clear a battle. */
  foes: Foe[];
  /** How many maps are won and left behind, so the map being played is the next one. */
  levelsSeen: number;
  /** The story card that opens the game has been read. */
  introSeen: boolean;
  /** The goals and what to build next are rolled up into the strip on Home. What to do now always shows. */
  goalsRolledUp: boolean;
  /** Whole raids shooed on this map. */
  raidsShooed: number;
  /** How far the place this map is about has come, see `SpotDef`. */
  spotStage: number;
  spotFund: SpotFund;
  heroXp: HeroXp;
  /** The hero the player is. */
  avatar: HeroId;
  /** Level ups still to be told, oldest first. */
  levelUps: LevelUpNews[];
  /** The quest whose mini game is open. The field holds still behind it. */
  playing: QuestId | null;
  /** That game was opened by a link to look at, so it neither costs nor gives anything. */
  trying: boolean;
  /** Old Quill's voice and the sounds of the field. */
  sound: boolean;
  /** The camp's tune. Off by itself, so the player can have their own music on. */
  music: boolean;
  /** The ending scene playing on the field. Everything else holds still. */
  scene: SceneId | null;
  /** The keeper's sword is out of the dragon stone, and the hero being played carries it. */
  hasSword: boolean;
  /** How many maps were won when the last ending scene was watched, so it plays once before its story card. */
  sceneSeenAt: number | null;

  startGame: (name: string) => void;
  collect: () => { ok: boolean; message: string };
  recruit: (id: HeroId) => { ok: boolean; message: string };
  /** Opens the quest's mini game, or does the quest when it has none. A finished game can be played again for fun. */
  startQuest: (id: QuestId) => { ok: boolean; message: string };
  /** Opens a mini game from any map just to look at it, without a reward. */
  tryQuest: (id: QuestId) => void;
  /** Closes the mini game. Nothing is paid or won by leaving. */
  leaveQuest: () => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  playScene: (id: SceneId) => void;
  /** The scene is over or was skipped. */
  endScene: () => void;
  /** Remembers how far a try at a mini game got, if it is the best so far. A game that is only tried out leaves no trace. */
  saveTry: (id: QuestId, share: number) => void;
  /** Pays for the quest and gives its reward, once, with any wood that was found on the way. */
  doQuest: (id: QuestId, foundWood?: number) => { ok: boolean; message: string };
  pickWood: (n: number, quiet?: boolean) => { ok: boolean; message: string; taken: number; leftover: number };
  pickCoins: (n: number, quiet?: boolean) => { ok: boolean; message: string; taken: number; leftover: number };
  dropWood: () => { ok: boolean; message: string };
  bankCarry: () => { ok: boolean; message: string };
  earnCoins: (n: number, quiet?: boolean) => { ok: boolean; message: string; taken: number; leftover: number };
  chopTree: (id: string) => { ok: boolean; message: string; revealedMine: boolean };
  /** Puts wood and coins into a square, one step or all at once, and builds when it is full. */
  payInto: (site: BuildSite, all?: boolean) => Payment;
  /** Moves one piece of each kind from your back into the Storage Hall. */
  storePiece: () => { wood: number; coins: number };
  chargeTower: (i: number) => { ok: boolean; message: string };
  /** A monster got into the hut and grabs what its kind likes. */
  raidCamp: (kind?: MonsterKind) => { ok: boolean; message: string };
  hitWall: (i: number, n?: number) => { ok: boolean; message: string; hp: number };
  hitTower: (i: number, n?: number) => { ok: boolean; message: string; hp: number };
  hitBuilding: (id: BuildingId, n?: number) => { ok: boolean; message: string; hp: number };
  repair: (target: RepairTarget) => { ok: boolean; done: boolean; message: string };
  say: (message: string) => void;
  saveFoes: (foes: Foe[]) => void;
  /** Closes a story card. After a won map, the party moves on to the next land. */
  seeLevels: () => void;
  rollGoals: (up: boolean) => void;
  countRaids: (n: number) => void;
  /** Experience for the party: all of it for `who` and half for the rest, or all of it for everyone. */
  earnXp: (n: number, who?: HeroId) => void;
  /** Swaps to another hero of the party. */
  playAs: (id: HeroId) => void;
  /** The first level up has been told. */
  nextLevelUp: () => void;
  /** Gives everything still standing in the camp some health back. */
  mendCamp: (n: number) => void;
  /** Puts some health back into one part of the camp, a broken one too. */
  mendPart: (part: BashHit, n: number) => void;
  /** Puts wood straight into the Storage Hall. */
  storeWood: (n: number) => void;
  /** Puts wood and coins that were left on the grass into the Storage Hall. */
  storeLoot: (loot: Fund) => void;
  /** The place on this map is reached, cleared or brought home. */
  advanceSpot: () => void;
  /** Puts food, wood and coins into the square of the place on this map. */
  paySpot: (all?: boolean) => Payment;
  markHordeWave: (n: number, levelN: number) => void;
  revealCells: (keys: string[]) => void;
  reset: () => void;
}

/** The woods and the raids of a map, before anybody has set foot in it. */
function freshWoods(n: number) {
  return {
    choppedTrees: [] as string[],
    revealedMines: [] as string[],
    revealedCells: startRevealed(),
    foes: [] as Foe[],
    hordeWave: 0,
    hordeLevelN: n,
    raidsShooed: 0,
    spotStage: firstStage(spotOf({ levelsSeen: n - 1 })),
    spotFund: emptySpotFund(),
  };
}

/** Empty land with the hut on it. */
function freshTown() {
  return {
    lastCollectAt: 0,
    buildingLevels: { ...NOTHING_BUILT, castle: 1 },
    buildingFund: {} as Record<string, Fund>,
    towerLevels: [0, 0, 0, 0],
    fortLevel: 0,
    outposts: [false, false],
    towerCharge: [0, 0, 0, 0],
    buildingHp: { ...NOTHING_BUILT, castle: maxBuildingHp('castle', 1) },
    towerHp: [0, 0, 0, 0],
    wallHp: fullWallHp(0),
  };
}

/** What starts over on every map: the woods, the raids, and the whole town. The party, its levels, stars, quests, stores and backpack are kept. */
const freshMap = (n: number) => ({ ...freshWoods(n), ...freshTown() });

type Stores = Pick<KidsState, 'resources' | 'buildingFund'>;

/** What the Storage Hall takes along to the next map: all that is in it, and what lies in squares that never filled up. */
export function takenAlong(s: Stores): Resources {
  return Object.values(s.buildingFund).reduce<Resources>((sum, fund) => gain(sum, fund), s.resources);
}

/** What the party unpacks on a new land, on top of what it takes along. Later maps ask for more, so they bring more. */
function supplies(n: number, stars: number): Resources {
  return { food: 22, wood: n > 1 ? 8 + n : 4, stars, coins: n > 1 ? 4 + n : 0 };
}

const initial = (): Omit<
  KidsState,
  | 'startGame'
  | 'collect'
  | 'recruit'
  | 'startQuest'
  | 'tryQuest'
  | 'leaveQuest'
  | 'toggleSound'
  | 'toggleMusic'
  | 'playScene'
  | 'endScene'
  | 'doQuest'
  | 'saveTry'
  | 'pickWood'
  | 'pickCoins'
  | 'dropWood'
  | 'bankCarry'
  | 'earnCoins'
  | 'chopTree'
  | 'payInto'
  | 'storePiece'
  | 'chargeTower'
  | 'raidCamp'
  | 'hitWall'
  | 'hitTower'
  | 'hitBuilding'
  | 'repair'
  | 'say'
  | 'saveFoes'
  | 'seeLevels'
  | 'rollGoals'
  | 'countRaids'
  | 'earnXp'
  | 'playAs'
  | 'nextLevelUp'
  | 'mendCamp'
  | 'mendPart'
  | 'storeWood'
  | 'storeLoot'
  | 'advanceSpot'
  | 'paySpot'
  | 'markHordeWave'
  | 'revealCells'
  | 'reset'
> => ({
  playerName: '',
  started: false,
  resources: supplies(1, 0),
  recruited: ['pip'],
  questsDone: [],
  bestTries: {},
  lastMessage: null,
  messageAt: 0,
  levelsSeen: 0,
  introSeen: false,
  goalsRolledUp: true,
  heroXp: { pip: 0 },
  avatar: 'pip',
  levelUps: [],
  playing: null,
  trying: false,
  sound: true,
  music: true,
  scene: null,
  sceneSeenAt: null,
  hasSword: false,
  carryingWood: 0,
  carryingCoins: 0,
  ...freshMap(1),
});

/** Experience for the party, with the news of who levelled up. */
function gainXp(state: KidsState, n: number, who?: HeroId): Pick<KidsState, 'heroXp' | 'levelUps'> {
  const { heroXp, ups } = shareXp(state.recruited, state.heroXp, withBonus(n, state.buildingLevels), who);
  return { heroXp, levelUps: ups.length ? [...state.levelUps, ...ups] : state.levelUps };
}

/** Marks a quest done and pays its reward, once. */
function questReward(state: KidsState, id: QuestId | undefined): Partial<KidsState> {
  const quest = QUESTS.find((q) => q.id === id);
  if (!quest || state.questsDone.includes(quest.id)) return {};
  return {
    questsDone: [...state.questsDone, quest.id],
    resources: gain(state.resources, { stars: quest.rewardStars, food: quest.rewardFood ?? 0, wood: quest.rewardWood ?? 0 }),
    ...gainXp(state, XP.quest),
  };
}

function emptyFund(): Fund {
  return { wood: 0, coins: 0 };
}

/** What the hero being played can carry of wood, and of coins. */
export function packMax(s: Pick<KidsState, 'avatar' | 'heroXp' | 'hasSword'>): number {
  return carryMax(levelOf(s.heroXp[s.avatar]), swordDoublesPack(s.hasSword));
}

function takeCarry(state: KidsState, kind: 'wood' | 'coins', n: number) {
  const taken = Math.min(Math.max(0, n), carryRoom(state, packMax(state))[kind]);
  const total = (kind === 'wood' ? state.carryingWood : state.carryingCoins) + taken;
  return { taken, leftover: Math.max(0, n) - taken, total };
}

function pullLoot(state: KidsState, wantW: number, wantC: number) {
  const takeCarryW = Math.min(state.carryingWood, wantW);
  const takeBankW = Math.min(state.resources.wood, wantW - takeCarryW);
  const takeCarryC = Math.min(state.carryingCoins, wantC);
  const takeBankC = Math.min(state.resources.coins, wantC - takeCarryC);
  return {
    takeCarryW,
    takeBankW,
    takeCarryC,
    takeBankC,
    takeW: takeCarryW + takeBankW,
    takeC: takeCarryC + takeBankC,
  };
}

function syncFort(towerLevels: number[], buildingLevels: Record<BuildingId, number>) {
  const built = towerLevels.filter((n) => n > 0).length;
  return { ...buildingLevels, lookout: built, wall: wallRankFrom(towerLevels) };
}

function keepGrewMessage(level: number): string {
  return `The hut grew to level ${level}! Now the towers can grow too.`;
}

function raiseOutpost(state: KidsState, post: number): Grown {
  const outposts = [0, 1].map((n) => n === post || Boolean(state.outposts[n]));
  const walls = wallRankFrom(towerRanks(state));
  const wallHp = [...state.wallHp];
  const opened = openYards(outposts, walls).filter((i) => !openYards(state.outposts, walls).includes(i));
  for (const i of opened) wallHp[4 + i] = maxWallEdgeHp(walls);
  return {
    message: outposts.every(Boolean)
      ? walls > 0
        ? 'Both mine towers stand, and the camp wall reaches round the gold mine now!'
        : 'Both towers watch over the gold mine! Once the camp has a wall, it will reach round the mine.'
      : 'A watch tower stands at the gold mine!',
    patch: { outposts, wallHp },
  };
}

type Grown = { message: string; patch: Partial<KidsState> };

function raiseTower(state: KidsState, i: number): Grown {
  const towerLevels = towerRanks(state);
  const prevWalls = wallRankFrom(towerLevels);
  const next = towerLevels[i] + 1;
  towerLevels[i] = next;
  const towerHp = [...(state.towerHp.length === 4 ? state.towerHp : [0, 0, 0, 0])];
  towerHp[i] = maxTowerHp(true, next);
  const walls = wallRankFrom(towerLevels);
  const behind = towerLevels.filter((n) => n < next).length;
  let message = `Tower is ${FORT_NAMES[next]}.`;
  if (walls > prevWalls) {
    message =
      walls === 1
        ? `All four towers are up, and a ${WALL_NAMES[1]} rings the camp!`
        : `All four towers match, so you have the ${WALL_NAMES[walls]} now! ${WALL_POWERS[walls]}`;
  } else if (next === 1) message = `Tower built! ${behind} more to raise the wall.`;
  else if (behind) message = `This tower is ${FORT_NAMES[next]} now! ${behind} more to upgrade the wall.`;
  return {
    message,
    patch: {
      towerLevels,
      towerHp,
      fortLevel: walls,
      wallHp: walls > prevWalls ? fullWallHp(walls) : state.wallHp,
      buildingLevels: syncFort(towerLevels, state.buildingLevels),
    },
  };
}

function raiseBuilding(state: KidsState, id: BuildingId, name: string, next: number): Grown {
  return {
    message: id === 'castle' ? keepGrewMessage(next) : next === 1 ? `The ${name} is built!` : `The ${name} is now level ${next}!`,
    patch: {
      buildingLevels: { ...state.buildingLevels, [id]: next },
      buildingHp: { ...state.buildingHp, [id]: maxBuildingHp(id, next) },
    },
  };
}

export const useKidsStore = create<KidsState>()(
  persist(
    (set, get) => ({
      ...initial(),

      startGame: (name) => {
        set({
          ...initial(),
          sound: get().sound,
          music: get().music,
          playerName: name.trim() || 'Ruler',
          started: true,
          lastCollectAt: 0,
        });
      },

      collect: () => {
        const state = get();
        const now = Date.now();
        const waitMs = 4000;
        if (now - state.lastCollectAt < waitMs) {
          const secs = Math.ceil((waitMs - (now - state.lastCollectAt)) / 1000);
          return { ok: false, message: `Wait ${secs}s for more supplies!` };
        }

        const { food, wood, coins } = collectYield(state.buildingLevels);
        const resources = gain(state.resources, { food, wood, coins });
        const message = coins
          ? `Collected +${food} food, +${wood} wood and +${coins} ${coins === 1 ? 'coin' : 'coins'}!`
          : `Collected +${food} food and +${wood} wood!`;
        set({ resources, lastCollectAt: now, lastMessage: message });
        return { ok: true, message };
      },

      recruit: (id) => {
        const state = get();
        if (state.recruited.includes(id)) {
          return { ok: false, message: 'Already in your party!' };
        }
        const hero = HEROES.find((h) => h.id === id);
        if (!hero) return { ok: false, message: 'Who?' };
        if (mapReached(state) < hero.fromMap) return { ok: false, message: `${hero.name} comes along later in the story.` };
        const held = heldBlock(hero, state.questsDone);
        if (held) return { ok: false, message: held };
        if (!canAfford(state.resources, hero.recruitCost)) {
          return { ok: false, message: 'Save up a bit more!' };
        }
        set({
          resources: pay(state.resources, hero.recruitCost),
          recruited: [...state.recruited, id],
          heroXp: { ...state.heroXp, [id]: joinXp(state.recruited, state.heroXp) },
          lastMessage: `${hero.name} the ${hero.race.toLowerCase()} ${hero.role.toLowerCase()} joined your party!`,
        });
        return {
          ok: true,
          message: `${hero.name} joined! ${hero.presence}`,
        };
      },

      startQuest: (id) => {
        const state = get();
        if (!MINI_GAMES[id]) return get().doQuest(id);
        const quest = QUESTS.find((q) => q.id === id);
        const block = state.questsDone.includes(id) || !quest ? null : questBlock(state, quest);
        if (block) return { ok: false, message: block };
        set({ playing: id, trying: false });
        return { ok: true, message: '' };
      },

      tryQuest: (id) => {
        if (MINI_GAMES[id]) set({ playing: id, trying: true });
      },

      leaveQuest: () => set({ playing: null, trying: false }),

      toggleSound: () => set({ sound: !get().sound }),
      toggleMusic: () => set({ music: !get().music }),

      playScene: (id) => set({ scene: id }),

      endScene: () => set({ scene: null, sceneSeenAt: get().levelsSeen, ...(get().scene === 'stone' ? { hasSword: true } : {}) }),

      saveTry: (id, share) => {
        const { trying, bestTries } = get();
        if (!trying && share > (bestTries[id] ?? 0)) set({ bestTries: { ...bestTries, [id]: Math.min(1, share) } });
      },

      doQuest: (id, foundWood = 0) => {
        const state = get();
        const quest = QUESTS.find((q) => q.id === id);
        if (!quest) return { ok: false, message: 'Quest missing.' };
        const block = questBlock(state, quest);
        if (block) return { ok: false, message: block };
        // From your back first, like the squares.
        const { wood = 0, coins = 0, ...rest } = quest.cost;
        const pulled = pullLoot(state, wood, coins);
        const resources = gain(pay(state.resources, { ...rest, wood: pulled.takeBankW, coins: pulled.takeBankC }), {
          stars: quest.rewardStars,
          food: quest.rewardFood ?? 0,
          wood: (quest.rewardWood ?? 0) + foundWood,
        });
        const friend = HEROES.find((h) => h.id === quest.frees && !state.recruited.includes(h.id));
        const message = `${friend ? `${friend.name} joined your party!` : 'Quest complete!'} +${quest.rewardStars} stars ⭐ +${withBonus(XP.quest, state.buildingLevels)} XP`;
        const grown = gainXp(state, XP.quest);
        set({
          resources,
          carryingWood: state.carryingWood - pulled.takeCarryW,
          carryingCoins: state.carryingCoins - pulled.takeCarryC,
          questsDone: [...state.questsDone, id],
          ...grown,
          ...(friend
            ? {
                recruited: [...state.recruited, friend.id],
                heroXp: { ...grown.heroXp, [friend.id]: joinXp(state.recruited, state.heroXp) },
              }
            : {}),
          lastMessage: message,
        });
        return { ok: true, message };
      },

      pickWood: (n, quiet) => {
        const state = get();
        const { taken, leftover, total } = takeCarry(state, 'wood', n);
        if (!taken) {
          const message = 'Your backpack is full of wood. Empty it at the Storage Hall.';
          if (!quiet) set({ lastMessage: message });
          return { ok: false, message, taken: 0, leftover: n };
        }
        const message =
          leftover || total >= packMax(state)
            ? `Your backpack is full of wood (${total}/${packMax(state)}). Empty it at the Storage Hall.`
            : `🪵 packed ${total}/${packMax(state)}. Empty it at the Storage Hall.`;
        set({ carryingWood: state.carryingWood + taken, lastMessage: quiet ? state.lastMessage : message });
        return { ok: true, message, taken, leftover };
      },

      pickCoins: (n, quiet) => {
        const state = get();
        const { taken, leftover, total } = takeCarry(state, 'coins', n);
        if (!taken) {
          const message = 'Your backpack is full of coins. Empty it at the Storage Hall.';
          if (!quiet) set({ lastMessage: message });
          return { ok: false, message, taken: 0, leftover: n };
        }
        const message =
          leftover || total >= packMax(state)
            ? `Your backpack is full of coins (${total}/${packMax(state)}). Empty it at the Storage Hall.`
            : `🪙 packed ${total}/${packMax(state)}. Empty it at the Storage Hall.`;
        set({ carryingCoins: state.carryingCoins + taken, lastMessage: quiet ? state.lastMessage : message });
        return { ok: true, message, taken, leftover };
      },

      dropWood: () => get().bankCarry(),

      bankCarry: () => {
        const state = get();
        const w = state.carryingWood;
        const c = state.carryingCoins;
        if (!w && !c) return { ok: false, message: 'Nothing on your back.' };
        const message = `Stored ${w} wood and ${c} coins in the Storage Hall.`;
        set({
          carryingWood: 0,
          carryingCoins: 0,
          resources: gain(state.resources, { wood: w, coins: c }),
          lastMessage: message,
        });
        return { ok: true, message };
      },

      chopTree: (id) => {
        const state = get();
        if (state.choppedTrees.includes(id)) return { ok: true, message: '', revealedMine: false };
        const choppedTrees = [...state.choppedTrees, id];
        const revealedMines = [...state.revealedMines];
        let revealedMine = false;
        let message = '';
        for (const mine of forestOf(currentLevel(state).n).mines) {
          if (revealedMines.includes(mine.id)) continue;
          if (mine.cover.every((t) => choppedTrees.includes(t))) {
            revealedMines.push(mine.id);
            revealedMine = true;
            message = `You found a gold mine! Stand beside it to dig for coins.${mine.id === CAMP_MINE_ID ? ' You can build watch towers there.' : ''}`;
          } else if (mine.cover.includes(id)) message = 'Something glitters under these pines! Chop the ones that sparkle.';
        }
        set({
          choppedTrees,
          revealedMines,
          ...(message ? { lastMessage: message, messageAt: Date.now() } : {}),
        });
        return { ok: true, message, revealedMine };
      },

      earnCoins: (n, quiet) => get().pickCoins(n, quiet),

      payInto: (site, all = false) => {
        const state = get();
        const plan = buildPlan(state, site);
        const none = { ok: false, built: false, back: emptyFund(), hall: emptyFund() };
        if (plan.status === 'locked' || plan.status === 'maxed') {
          return { ...none, message: plan.reason || `${plan.name} is as big as it gets.` };
        }
        const step = (kind: 'wood' | 'coins') => {
          const line = plan.cost.find((l) => l.kind === kind);
          if (!line) return 0;
          const left = line.need - line.paid;
          return all ? left : Math.min(left, Math.ceil(line.need / PAY_STEPS));
        };
        const pulled = pullLoot(state, step('wood'), step('coins'));
        const before = state.buildingFund[site] ?? emptyFund();
        const fund = { wood: before.wood + pulled.takeW, coins: before.coins + pulled.takeC };
        const need = (kind: 'wood' | 'coins') => plan.cost.find((l) => l.kind === kind)?.need ?? 0;
        const full = fund.wood >= need('wood') && fund.coins >= need('coins');
        if (!full && !pulled.takeW && !pulled.takeC) return { ...none, message: `Need ${shortText(plan)}.` };

        // Tools can make a half-paid square cheaper, and old saves can hold more than it costs. The rest goes to the hall.
        const spare = full ? { wood: fund.wood - need('wood'), coins: fund.coins - need('coins') } : emptyFund();
        const i = towerIndex(site);
        const post = outpostIndex(site);
        const grown = !full
          ? null
          : i >= 0
            ? raiseTower(state, i)
            : post >= 0
              ? raiseOutpost(state, post)
            : raiseBuilding(state, site as BuildingId, plan.name, plan.level + 1);
        set({
          carryingWood: state.carryingWood - pulled.takeCarryW,
          carryingCoins: state.carryingCoins - pulled.takeCarryC,
          resources: gain(pay(state.resources, { wood: pulled.takeBankW, coins: pulled.takeBankC }), spare),
          buildingFund: { ...state.buildingFund, [site]: full ? emptyFund() : fund },
          ...(grown ? { ...grown.patch, lastMessage: grown.message, messageAt: Date.now() } : {}),
        });
        return {
          ok: true,
          built: full,
          message: grown?.message ?? '',
          back: { wood: pulled.takeCarryW, coins: pulled.takeCarryC },
          hall: { wood: pulled.takeBankW, coins: pulled.takeBankC },
        };
      },

      storePiece: () => {
        const state = get();
        const piece = { wood: Math.min(1, state.carryingWood), coins: Math.min(1, state.carryingCoins) };
        if (piece.wood || piece.coins) {
          set({
            carryingWood: state.carryingWood - piece.wood,
            carryingCoins: state.carryingCoins - piece.coins,
            resources: gain(state.resources, piece),
          });
        }
        return piece;
      },

      hitWall: (i, n = 1) => {
        const state = get();
        const fortLevel = state.fortLevel ?? 0;
        const max = maxWallEdgeHp(fortLevel);
        if (max <= 0) return { ok: false, message: 'No wall there.', hp: 0 };
        const wallHp = [...state.wallHp];
        const hp = Math.max(0, (wallHp[i] ?? max) - n);
        wallHp[i] = hp;
        const message = hp <= 0 ? 'A wall gave way! Tap where it stood to repair it with wood.' : state.lastMessage;
        set({ wallHp, lastMessage: message ?? state.lastMessage });
        return { ok: true, message: message ?? '', hp };
      },

      hitTower: (i, n = 1) => {
        const state = get();
        const lv = state.towerLevels[i] ?? 0;
        const placed = lv > 0;
        const max = maxTowerHp(placed, lv);
        if (max <= 0) return { ok: false, message: 'No tower there.', hp: 0 };
        const towerHp = [...(state.towerHp.length === 4 ? state.towerHp : [0, 0, 0, 0])];
        const hp = Math.max(0, (towerHp[i] ?? max) - n);
        towerHp[i] = hp;
        const message = hp <= 0 ? 'A tower is down! Tap it to repair it with wood.' : state.lastMessage;
        set({ towerHp, lastMessage: message ?? state.lastMessage });
        return { ok: true, message: message ?? '', hp };
      },

      hitBuilding: (id, n = 1) => {
        const state = get();
        const level = state.buildingLevels[id] ?? 0;
        const max = maxBuildingHp(id, level);
        if (max <= 0) return { ok: false, message: 'Nothing to bash.', hp: 0 };
        const hp = Math.max(0, (state.buildingHp[id] ?? max) - n);
        const message = hp <= 0 ? `${BUILDINGS.find((b) => b.id === id)?.name ?? 'A building'} is battered! Tap it to repair it with wood.` : state.lastMessage;
        set({ buildingHp: { ...state.buildingHp, [id]: hp }, lastMessage: message ?? state.lastMessage });
        return { ok: true, message: message ?? '', hp };
      },

      repair: (target) => {
        const state = get();
        const parts = repairParts(state, target);
        const heals = woodHeals(state.buildingLevels);
        const need = repairWood(parts, heals);
        if (!need) return { ok: false, done: true, message: 'Nothing to repair here.' };
        const { takeW, takeCarryW, takeBankW } = pullLoot(state, need, 0);
        if (!takeW) return { ok: false, done: false, message: 'You need wood to repair this.' };
        const hp = applyRepair(parts, takeW, heals);
        const left = need - takeW;
        const tower = /^tower-(\d)$/.exec(target);
        const what = target === 'wall' ? 'wall' : tower ? 'tower' : (BUILDINGS.find((b) => b.id === target)?.name ?? 'building');
        const message = left ? `Patched the ${what} with ${takeW} wood. ${left} more to finish.` : `The ${what} is good as new!`;
        set({
          carryingWood: state.carryingWood - takeCarryW,
          resources: { ...state.resources, wood: state.resources.wood - takeBankW },
          lastMessage: message,
          messageAt: Date.now(),
          ...(target === 'wall'
            ? { wallHp: [...hp, ...state.wallHp.slice(hp.length)] }
            : tower
              ? { towerHp: [0, 1, 2, 3].map((i) => (i === Number(tower[1]) ? hp[0] : state.towerHp[i] ?? 0)) }
              : { buildingHp: { ...state.buildingHp, [target]: hp[0] } }),
        });
        return { ok: true, done: left === 0, message };
      },

      say: (message) => set({ lastMessage: message, messageAt: Date.now() }),

      saveFoes: (foes) => set({ foes }),

      seeLevels: () => {
        const state = get();
        const won = levelsCleared(state);
        if (won <= state.levelsSeen) set({ introSeen: true });
        // The last map stays as it is, to play on in.
        else set({ introSeen: true, levelsSeen: won, ...gainXp(state, XP.map * (won - state.levelsSeen)), ...(campaignComplete({ levelsSeen: won }) ? {} : { ...freshMap(won + 1), resources: gain(supplies(won + 1, 0), takenAlong(state)) }) });
      },

      rollGoals: (up) => set({ goalsRolledUp: up }),

      countRaids: (n) => {
        const state = get();
        const raidsShooed = state.raidsShooed + n;
        const goal = currentLevel(state).winRaids;
        const news = goal && raidsShooed <= goal ? { lastMessage: `Raid shooed! ${raidsShooed} of ${goal}.`, messageAt: Date.now() } : {};
        set({ raidsShooed, ...news });
      },

      earnXp: (n, who) => set(gainXp(get(), n, who)),

      playAs: (id) => {
        if (get().recruited.includes(id)) set({ avatar: id });
      },

      nextLevelUp: () => set({ levelUps: get().levelUps.slice(1) }),

      mendCamp: (n) => {
        const { wallHp, towerHp, buildingHp, fortLevel, towerLevels, buildingLevels } = get();
        const mend = (hp: number, max: number) => (hp > 0 ? Math.min(Math.max(hp, max), hp + n) : hp);
        set({
          wallHp: wallHp.map((hp) => mend(hp, maxWallEdgeHp(fortLevel))),
          towerHp: towerHp.map((hp, i) => mend(hp, maxTowerHp(towerLevels[i] > 0, towerLevels[i]))),
          buildingHp: Object.fromEntries(
            (Object.entries(buildingHp) as [BuildingId, number][]).map(([id, hp]) => [id, mend(hp, maxBuildingHp(id, buildingLevels[id]))])
          ) as Record<BuildingId, number>,
        });
      },

      mendPart: (part, n) => {
        const { wallHp, towerHp, buildingHp, fortLevel, towerLevels, buildingLevels } = get();
        const mend = (hp: number, max: number) => (hp < max ? Math.min(max, hp + n) : hp);
        if (part.kind === 'building') {
          const max = maxBuildingHp(part.id, buildingLevels[part.id]);
          set({ buildingHp: { ...buildingHp, [part.id]: mend(buildingHp[part.id] ?? max, max) } });
        } else if (part.kind === 'tower') {
          set({ towerHp: towerHp.map((hp, i) => (i === part.i ? mend(hp, maxTowerHp(towerLevels[i] > 0, towerLevels[i])) : hp)) });
        } else set({ wallHp: wallHp.map((hp, i) => (i === part.i ? mend(hp, maxWallEdgeHp(fortLevel)) : hp)) });
      },

      storeLoot: (loot) => set({ resources: gain(get().resources, loot) }),

      storeWood: (n) => set({ resources: gain(get().resources, { wood: n }) }),

      advanceSpot: () => {
        const state = get();
        const spot = spotOf(state);
        if (!spot || state.spotStage >= 2) return;
        const stage = state.spotStage + 1;
        set({
          spotStage: stage,
          ...(stage >= 2 ? questReward(state, spot.quest) : {}),
          lastMessage: spot.news[stage - 1],
          messageAt: Date.now(),
        });
      },

      paySpot: (all = false) => {
        const state = get();
        const cost = spotCost(state);
        const none = { ok: false, built: false, message: '', back: emptyFund(), hall: emptyFund() };
        const step = (kind: 'food' | 'wood' | 'coins') => {
          const line = cost.find((l) => l.kind === kind);
          if (!line) return 0;
          const left = line.need - line.paid;
          return all ? left : Math.min(left, Math.ceil(line.need / PAY_STEPS));
        };
        const pulled = pullLoot(state, step('wood'), step('coins'));
        const food = Math.min(state.resources.food, step('food'));
        if (!food && !pulled.takeW && !pulled.takeC) return none;
        const spotFund = {
          food: state.spotFund.food + food,
          wood: state.spotFund.wood + pulled.takeW,
          coins: state.spotFund.coins + pulled.takeC,
        };
        set({
          carryingWood: state.carryingWood - pulled.takeCarryW,
          carryingCoins: state.carryingCoins - pulled.takeCarryC,
          resources: pay(state.resources, { food, wood: pulled.takeBankW, coins: pulled.takeBankC }),
          spotFund,
        });
        const built = cost.every((l) => spotFund[l.kind] >= l.need);
        if (built) get().advanceSpot();
        return {
          ok: true,
          built,
          message: '',
          back: { wood: pulled.takeCarryW, coins: pulled.takeCarryC },
          hall: { wood: pulled.takeBankW, coins: pulled.takeBankC },
        };
      },

      markHordeWave: (n, levelN) => {
        set({ hordeWave: n, hordeLevelN: levelN });
      },

      raidCamp: (kind = 'troll') => {
        const { one, takes } = MONSTERS[kind];
        const n = Math.min(3, get().resources[takes]);
        const message = n
          ? `${one} nicked ${n} ${takes === 'coins' && n === 1 ? 'coin' : takes}! Shoo it out of the camp.`
          : `${one} is in the camp! Shoo it away.`;
        set({
          resources: n ? { ...get().resources, [takes]: get().resources[takes] - n } : get().resources,
          lastMessage: message,
          messageAt: Date.now(),
        });
        return { ok: true, message };
      },

      chargeTower: (i) => {
        const state = get();
        if (state.resources.stars < 1) {
          return { ok: false, message: 'Need a star to power the tower.' };
        }
        const towerCharge = [...state.towerCharge];
        towerCharge[i] = (towerCharge[i] ?? 0) + 1;
        set({
          resources: pay(state.resources, { stars: 1 }),
          towerCharge,
          buildingLevels: {
            ...state.buildingLevels,
            lookout: Math.max(state.buildingLevels.lookout ?? 0, i + 1),
          },
          lastMessage: 'The watch tower drinks a star and glows!',
        });
        return { ok: true, message: 'Tower powered!' };
      },

      revealCells: (keys) => {
        const have = new Set(get().revealedCells);
        let changed = false;
        for (const k of keys) {
          if (!have.has(k)) {
            have.add(k);
            changed = true;
          }
        }
        if (changed) set({ revealedCells: [...have] });
      },

      reset: () => set({ ...initial(), sound: get().sound, music: get().music }),
    }),
    {
      // Save key keeps the old Little Keep name so existing saved games still load.
      name: 'little-keep-save-v1',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<KidsState>;
        let carryingWood = p.carryingWood ?? 0;
        let carryingCoins = p.carryingCoins ?? 0;
        const resources = {
          ...current.resources,
          ...p.resources,
          coins: p.resources?.coins ?? current.resources.coins,
        };
        const hydrated = hydrateTowers(p.towerLevels, p.fortLevel);
        const buildingLevels = { ...current.buildingLevels, ...p.buildingLevels };
        buildingLevels.wall = hydrated.fortLevel;
        // Saves from before the story maps have no spot. Their woods are the ones of map 1.
        const old = p.spotStage === undefined;
        const levelsSeen = old
          ? mapsWonByOldSave({
              questsDone: p.questsDone ?? current.questsDone,
              recruited: p.recruited ?? current.recruited,
              buildingLevels,
            })
          : Math.max(0, Math.min(LEVELS.length, p.levelsSeen ?? 0));
        const recruited = p.recruited ?? current.recruited;
        // Friends who joined before there was a quest to free them.
        const questsDone = [...(p.questsDone ?? current.questsDone)];
        for (const q of QUESTS) if (q.frees && recruited.includes(q.frees) && !questsDone.includes(q.id)) questsDone.push(q.id);
        // Saves from before best tries were kept: a quest that is done was won.
        const bestTries = p.bestTries ?? Object.fromEntries(questsDone.filter((id) => MINI_GAMES[id] && 'lost' in MINI_GAMES[id]).map((id) => [id, 1]));
        // Saves from before heroes had levels get them for the maps they have won.
        const heroXp = p.heroXp ?? Object.fromEntries(recruited.map((id) => [id, levelsSeen * OLD_SAVE_MAP_XP]));
        // They keep the town they have built until this map is won, like any save that is part way through a map.
        // The sword of map 4 came later: a save that has left that map has pulled it.
        const hasSword = p.hasSword ?? levelsSeen >= 4;
        const avatar = p.avatar && recruited.includes(p.avatar) ? p.avatar : 'pip';
        // Anything that doesn't fit the pack goes into the Storage Hall.
        const max = packMax({ avatar, heroXp, hasSword });
        resources.wood += Math.max(0, carryingWood - max);
        resources.coins += Math.max(0, carryingCoins - max);
        carryingWood = Math.min(carryingWood, max);
        carryingCoins = Math.min(carryingCoins, max);
        const moved = old && levelsSeen > 0 ? freshWoods(Math.min(LEVELS.length, levelsSeen + 1)) : {};
        return {
          ...current,
          ...p,
          // A toast belongs to the session that raised it, so don't replay it on load.
          lastMessage: null,
          levelUps: [],
          playing: null,
          trying: false,
          scene: null,
          sceneSeenAt: null,
          questsDone,
          bestTries,
          heroXp,
          avatar,
          hasSword,
          // One switch used to turn off everything, so a save that was silent stays silent.
          music: p.music ?? p.sound ?? current.music,
          resources,
          buildingLevels,
          levelsSeen,
          goalsRolledUp: p.goalsRolledUp ?? true,
          introSeen: !old && (p.introSeen ?? false),
          revealedCells: p.revealedCells ?? current.revealedCells,
          towerCharge: p.towerCharge?.length === 4 ? p.towerCharge : current.towerCharge,
          carryingWood,
          carryingCoins,
          buildingFund: p.buildingFund ?? current.buildingFund,
          towerLevels: hydrated.towerLevels,
          fortLevel: hydrated.fortLevel,
          buildingHp: p.buildingHp
            ? { ...current.buildingHp, ...p.buildingHp }
            : (() => {
                const lv = { ...current.buildingLevels, ...p.buildingLevels };
                const hp = { ...current.buildingHp };
                (Object.keys(lv) as BuildingId[]).forEach((id) => {
                  if ((lv[id] ?? 0) > 0) hp[id] = maxBuildingHp(id, lv[id] ?? 0);
                });
                return hp;
              })(),
          towerHp:
            p.towerHp?.length === 4
              ? p.towerHp
              : hydrated.towerLevels.map((n) => (n > 0 ? maxTowerHp(true, n) : 0)),
          wallHp: savedWallHp(p.wallHp, hydrated.fortLevel),
          hordeWave: p.hordeWave ?? 0,
          hordeLevelN: p.hordeLevelN ?? 1,
          choppedTrees: p.choppedTrees ?? current.choppedTrees,
          revealedMines: p.revealedMines ?? current.revealedMines,
          outposts: p.outposts?.length === 2 ? p.outposts : current.outposts,
          foes: (p.foes ?? []).filter((f) => f.hp > 0),
          ...moved,
        };
      },
    }
  )
);

/** Everything the story's goals look at. */
export function useProgress(): ProgressSnap {
  return useKidsStore(
    useShallow((s) => ({
      questsDone: s.questsDone,
      recruited: s.recruited,
      buildingLevels: s.buildingLevels,
      levelsSeen: s.levelsSeen,
      raidsShooed: s.raidsShooed,
      spotStage: s.spotStage,
      revealedMines: s.revealedMines,
    }))
  );
}
