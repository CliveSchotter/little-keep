import { HUT_FROM, LEVELS } from '../data/campaign';
import { BUILDINGS } from '../data/catalog';
import type { BuildingId, Fund, Resources, TownBuildingId } from '../data/types';
import { collectYield, scaleCost } from './economy';
import { TOWER_MAX_RANK, keepCanGrow, towerCanGrow, towerRanks, type KeepSnap } from './keep';
import { pace, withBonus, woodHeals } from './perks';
import { landOf, type PlotId } from './town';
import { CAMP_MINE_ID, FORT_NAMES, OUTPOST_COINS, OUTPOST_COST, TOWER_COST } from './world';

export type BuildSite = 'castle' | 'farm' | 'hut' | 'workshop' | 'mill' | TownBuildingId | `tower-${number}` | `outpost-${number}`;

export type BuildSnap = KeepSnap & {
  resources: Resources;
  carryingWood: number;
  carryingCoins: number;
  buildingFund: Record<string, Fund>;
  /** Maps won. Some plots wait for the story. Left out, nothing waits. */
  levelsSeen?: number;
  /** Gold found, and which of the two watch towers at the camp's mine stand. */
  revealedMines?: string[];
  outposts?: boolean[];
  /** Health of the corner towers. Left out, they all stand. */
  towerHp?: number[];
};

/** `paid` is already in the square. `have` is that plus everything in the Storage Hall and on your back. */
export type CostLine = { kind: 'wood' | 'coins' | 'food'; have: number; need: number; paid: number };

export type BuildPlan = {
  site: BuildSite;
  name: string;
  /** For tags and the guide, where space is tight. */
  short: string;
  level: number;
  maxLevel: number;
  /** `short` means the plot is open but there isn't enough wood or coins yet. */
  status: 'ready' | 'short' | 'locked' | 'maxed';
  /** What to do first, when locked. */
  reason: string;
  /** Few enough letters for a tag on the field. */
  lock: string;
  cost: CostLine[];
  gain: string;
};

export const TOWER_SITES: BuildSite[] = ['tower-0', 'tower-1', 'tower-2', 'tower-3'];
/** The watch towers at the camp's gold mine. */
export const OUTPOST_SITES: BuildSite[] = ['outpost-0', 'outpost-1'];
const FIRST_SITES: BuildSite[] = ['castle', 'farm', 'hut', 'workshop', 'mill'];
/** In the order the maps bring them. */
export const TOWN_SITES: TownBuildingId[] = ['bakery', 'cottage', 'mason', 'stable', 'fountain', 'archery', 'inn'];
export const CAMP_SITES: BuildSite[] = [...FIRST_SITES, ...TOWN_SITES];

/** The building that opens on this map, if it brings one. */
export function newOnMap(n: number) {
  return BUILDINGS.find((b) => b.fromMap === n);
}

/** Whether the town of this map has a place for it. Every town has its corners and its mine, and its own choice of buildings. */
export function onMap(site: BuildSite, n: number): boolean {
  return !CAMP_SITES.includes(site) || Boolean(landOf(n).plots[site as PlotId]);
}

export function isBuildSite(target: string): target is BuildSite {
  return CAMP_SITES.includes(target as BuildSite) || TOWER_SITES.includes(target as BuildSite) || OUTPOST_SITES.includes(target as BuildSite);
}

export function towerIndex(site: string): number {
  const m = /^tower-([0-3])$/.exec(site);
  return m ? Number(m[1]) : -1;
}

export function outpostIndex(site: string): number {
  return OUTPOST_SITES.indexOf(site as BuildSite);
}

export function campMineFound(state: Pick<BuildSnap, 'revealedMines'>): boolean {
  return Boolean(state.revealedMines?.includes(CAMP_MINE_ID));
}

/** Built once. From then on a tower at the mine is made of whatever the camp's wall is. */
export function outpostRank(state: Pick<BuildSnap, 'outposts'>, i: number, wall: number): number {
  return state.outposts?.[i] ? Math.max(1, wall) : 0;
}

/** Every town starts from nothing, so on later maps, where there is more to build, everything costs less. */
const LAND_DISCOUNT = 0.05;
const LAND_DISCOUNT_MAX = 0.4;

export function buildDiscount(state: KeepSnap & { levelsSeen?: number }): number {
  return (state.buildingLevels.workshop ?? 0) * 0.08 + Math.min(LAND_DISCOUNT_MAX, LAND_DISCOUNT * (state.levelsSeen ?? 0));
}

function costLines(state: BuildSnap, cost: Partial<Resources>, fund?: Fund): CostLine[] {
  const line = (kind: 'wood' | 'coins', own: number): CostLine => {
    const need = cost[kind] ?? 0;
    const inside = fund?.[kind] ?? 0;
    return { kind, have: own + inside, need, paid: Math.min(need, inside) };
  };
  return [
    line('wood', state.resources.wood + state.carryingWood),
    line('coins', state.resources.coins + state.carryingCoins),
  ].filter((l) => l.need > 0);
}

function gainText(state: BuildSnap, site: BuildSite, level: number): string {
  if (towerIndex(site) >= 0) {
    return level === 0
      ? 'Its archer shoos anyone who steps inside the ring around it.'
      : `${level + 1 === 3 ? 'An' : 'A'} ${FORT_NAMES[level + 1]} tower is tougher and hits harder. Its archer shoots farther, so the ring grows.`;
  }
  if (site === 'castle') {
    const opens = BUILDINGS.find((b) => b.unlockCastle === level + 1);
    if (opens) return `Opens the ${opens.name}, and towers can grow to ${FORT_NAMES[level + 1]}.`;
    return level + 1 <= TOWER_MAX_RANK ? `Towers can grow to ${FORT_NAMES[level + 1]}.` : 'Your hut becomes a grand castle.';
  }
  const levels = state.buildingLevels;
  const grown = { ...levels, [site]: level + 1 };
  if (site === 'workshop') return 'Everything you build costs a bit less.';
  if (site === 'mason') return `Each piece of wood mends ${woodHeals(grown)} health instead of ${woodHeals(levels)}.`;
  if (site === 'stable') return `Your heroes walk ${Math.round((pace(grown) - 1) * 100)}% faster.`;
  if (site === 'fountain') return `Everyone earns ${withBonus(100, grown) - 100}% more XP.`;
  if (site === 'archery') return level ? 'Your archers shoot farther still.' : 'All your archers shoot a bit farther.';
  const now = collectYield(levels);
  const then = collectYield(grown);
  if (site === 'farm' && level === 0) return `Tap the farm to collect ${then.food} food and ${then.wood} wood.`;
  const more = (['food', 'wood', 'coins'] as const)
    .filter((kind) => then[kind] > now[kind])
    .map((kind) => `${then[kind] - now[kind]} more ${kind === 'coins' && then.coins - now.coins === 1 ? 'coin' : kind}`)
    .join(' and ');
  return `${more} each time you collect from the farm.`;
}

export function buildPlan(state: BuildSnap, site: BuildSite): BuildPlan {
  const i = towerIndex(site);
  if (i >= 0) {
    const level = towerRanks(state)[i];
    const grow = towerCanGrow(state, i);
    const maxed = level >= TOWER_MAX_RANK;
    // A fallen tower takes no wood for its next level, or there may be none left to repair it with.
    const down = level > 0 && grow.ok && (state.towerHp?.[i] ?? 1) <= 0;
    const cost = maxed ? [] : costLines(state, scaleCost(TOWER_COST, level + 1, buildDiscount(state)), state.buildingFund[site]);
    return {
      site,
      name: 'Security Tower',
      short: 'Tower',
      level,
      maxLevel: TOWER_MAX_RANK,
      status: maxed ? 'maxed' : !grow.ok || down ? 'locked' : cost.every((l) => l.have >= l.need) ? 'ready' : 'short',
      reason: down ? 'Repair this tower first. Then you can upgrade it.' : grow.ok ? '' : grow.message,
      lock: down ? 'Repair' : '',
      cost,
      gain: maxed ? '' : gainText(state, site, level),
    };
  }

  const post = outpostIndex(site);
  if (post >= 0) {
    const built = Boolean(state.outposts?.[post]);
    const cost = built ? [] : costLines(state, scaleCost(OUTPOST_COST, 1, buildDiscount(state)), state.buildingFund[site]);
    const found = campMineFound(state);
    return {
      site,
      name: 'Mine Tower',
      short: 'Mine Tower',
      level: built ? 1 : 0,
      maxLevel: 1,
      status: built ? 'maxed' : !found ? 'locked' : cost.every((l) => l.have >= l.need) ? 'ready' : 'short',
      reason: found ? '' : 'Find the gold mine first. Look for pines that sparkle, south of the camp.',
      lock: '',
      cost,
      gain: built ? '' : `It shoos trolls away from the gold mine, and every dig there gives ${OUTPOST_COINS} more coins. With both, the camp wall grows round the mine.`,
    };
  }

  const def = BUILDINGS.find((b) => b.id === site)!;
  const level = Math.max(site === 'castle' ? 1 : 0, state.buildingLevels[site as BuildingId] ?? 0);
  const maxed = level >= def.maxLevel;
  const hut = Math.max(1, state.buildingLevels.castle ?? 1);
  const gate = site === 'castle' ? keepCanGrow(state) : null;
  const closed = hut < def.unlockCastle;
  // The story opens some things later: a hut that runs ahead would finish maps before they are reached.
  const from = site === 'castle' ? (HUT_FROM[level + 1] ?? 1) : level === 0 ? (def.fromMap ?? 1) : 1;
  const early = !closed && (state.levelsSeen ?? Infinity) + 1 < from;
  const locked = closed || early || (gate !== null && !gate.ok);
  const cost = maxed ? [] : costLines(state, scaleCost(def.baseCost, level + 1, buildDiscount(state)), state.buildingFund[site]);
  return {
    site,
    name: def.name,
    short: def.name,
    level,
    maxLevel: def.maxLevel,
    status: maxed ? 'maxed' : locked ? 'locked' : cost.every((l) => l.have >= l.need) ? 'ready' : 'short',
    reason: closed
      ? `Grow the Camp Hut to level ${def.unlockCastle} to open this plot.`
      : early
        ? from > LEVELS.length
          ? 'The hut can grow again in the next land.'
          : site === 'castle'
            ? `The hut can grow again on level ${from}.`
            : `You can build this on level ${from}.`
        : gate && !gate.ok ? gate.message : '',
    lock: closed ? `Hut ${def.unlockCastle}` : early ? (from > LEVELS.length ? 'Later' : `Level ${from}`) : gate && !gate.ok ? `${gate.have}/${gate.need} towers` : '',
    cost,
    gain: maxed ? '' : gainText(state, site, level),
  };
}

/** "4 more wood and 8 more coins", or nothing when there is enough. */
export function shortText(plan: BuildPlan): string {
  return plan.cost
    .filter((l) => l.have < l.need)
    .map((l) => `${l.need - l.have} more ${l.kind === 'coins' && l.need - l.have === 1 ? 'coin' : l.kind}`)
    .join(' and ');
}

/** Where the missing piece comes from. */
export function findText(plan: BuildPlan, mine = false): string {
  const coins = mine ? 'Dig at the gold mine for coins.' : 'Shoo trolls for coins.';
  const missing = plan.cost.filter((l) => l.have < l.need).map((l) => l.kind);
  if (!missing.length) return '';
  if (missing.length === 2) return `Chop pines for wood. ${coins}`;
  return missing[0] === 'wood' ? 'Chop pines to get wood.' : mine ? coins : 'Shoo trolls to get coins.';
}

/** How full the square is, 0 to 1. */
export function paidShare(plan: Pick<BuildPlan, 'cost'>): number {
  const need = plan.cost.reduce((n, l) => n + l.need, 0);
  return need ? plan.cost.reduce((n, l) => n + l.paid, 0) / need : 0;
}

/** The one thing to build next: corner towers, then empty plots, then the hut, then the towers at the mine, then stronger towers. */
export function nextBuild(state: BuildSnap): BuildPlan | null {
  const open = (p: BuildPlan) => p.status === 'ready' || p.status === 'short';
  const towers = TOWER_SITES.map((s) => buildPlan(state, s)).filter(open);
  const camp = CAMP_SITES.map((s) => buildPlan(state, s)).filter(open);
  // One you have started comes before one you haven't.
  const empty = (list: BuildPlan[]) => list.filter((p) => p.level === 0).sort((a, b) => paidShare(b) - paidShare(a))[0];
  return (
    empty(towers) ??
    empty(camp) ??
    camp.find((p) => p.site === 'castle') ??
    OUTPOST_SITES.map((s) => buildPlan(state, s)).find(open) ??
    towers.sort((a, b) => a.level - b.level)[0] ??
    camp.sort((a, b) => a.level - b.level)[0] ??
    null
  );
}
