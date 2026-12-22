import { BUILDINGS } from '../data/catalog';
import type { BuildingId, Fund, Resources } from '../data/types';
import { collectYield, scaleCost } from './economy';
import { TOWER_MAX_RANK, keepCanGrow, towerCanGrow, towerRanks, type KeepSnap } from './keep';
import { FORT_NAMES, TOWER_COST } from './world';

export type BuildSite = 'castle' | 'farm' | 'hut' | 'workshop' | 'mill' | `tower-${number}`;

export type BuildSnap = KeepSnap & {
  resources: Resources;
  carryingWood: number;
  carryingCoins: number;
  buildingFund: Record<string, Fund>;
};

export type CostLine = { kind: 'wood' | 'coins'; have: number; need: number };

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
export const CAMP_SITES: BuildSite[] = ['castle', 'farm', 'hut', 'workshop', 'mill'];

export function isBuildSite(target: string): target is BuildSite {
  return CAMP_SITES.includes(target as BuildSite) || TOWER_SITES.includes(target as BuildSite);
}

export function towerIndex(site: string): number {
  const m = /^tower-([0-3])$/.exec(site);
  return m ? Number(m[1]) : -1;
}

export function buildDiscount(state: KeepSnap): number {
  return (state.buildingLevels.workshop ?? 0) * 0.08;
}

function costLines(state: BuildSnap, cost: Partial<Resources>, fund?: Fund): CostLine[] {
  // The storehouse, your back, and anything already put into this plot all count.
  const lines: CostLine[] = [
    { kind: 'wood', have: state.resources.wood + state.carryingWood + (fund?.wood ?? 0), need: cost.wood ?? 0 },
    { kind: 'coins', have: state.resources.coins + state.carryingCoins + (fund?.coins ?? 0), need: cost.coins ?? 0 },
  ];
  return lines.filter((l) => l.need > 0);
}

function gainText(state: BuildSnap, site: BuildSite, level: number): string {
  if (towerIndex(site) >= 0) {
    return level === 0
      ? 'It shoos trolls away from this corner.'
      : `A ${FORT_NAMES[level + 1]} tower is tougher and shoots farther.`;
  }
  if (site === 'castle') {
    const opens = BUILDINGS.find((b) => b.unlockCastle === level + 1);
    if (opens) return `Opens the ${opens.name}, and towers can grow to ${FORT_NAMES[level + 1]}.`;
    return level + 1 <= TOWER_MAX_RANK ? `Towers can grow to ${FORT_NAMES[level + 1]}.` : 'Your hut becomes a grand castle.';
  }
  if (site === 'workshop') return 'Everything you build costs a bit less.';
  const now = collectYield(state.buildingLevels);
  const then = collectYield({ ...state.buildingLevels, [site]: level + 1 });
  if (site === 'farm' && level === 0) return `Tap the farm to collect ${then.food} food and ${then.wood} wood.`;
  const more = site === 'hut' ? `${then.wood - now.wood} more wood` : `${then.food - now.food} more food`;
  return `${more} each time you collect from the farm.`;
}

export function buildPlan(state: BuildSnap, site: BuildSite): BuildPlan {
  const i = towerIndex(site);
  if (i >= 0) {
    const level = towerRanks(state)[i];
    const grow = towerCanGrow(state, i);
    const maxed = level >= TOWER_MAX_RANK;
    const cost = maxed ? [] : costLines(state, scaleCost(TOWER_COST, level + 1, buildDiscount(state)), state.buildingFund[site]);
    return {
      site,
      name: 'Security Tower',
      short: 'Tower',
      level,
      maxLevel: TOWER_MAX_RANK,
      status: maxed ? 'maxed' : !grow.ok ? 'locked' : cost.every((l) => l.have >= l.need) ? 'ready' : 'short',
      reason: grow.ok ? '' : grow.message,
      lock: '',
      cost,
      gain: maxed ? '' : gainText(state, site, level),
    };
  }

  const def = BUILDINGS.find((b) => b.id === site)!;
  const level = Math.max(site === 'castle' ? 1 : 0, state.buildingLevels[site as BuildingId] ?? 0);
  const maxed = level >= def.maxLevel;
  const hut = Math.max(1, state.buildingLevels.castle ?? 1);
  const gate = site === 'castle' ? keepCanGrow(state) : null;
  const closed = hut < def.unlockCastle;
  const locked = closed || (gate !== null && !gate.ok);
  const cost = maxed ? [] : costLines(state, scaleCost(def.baseCost, level + 1, buildDiscount(state)));
  return {
    site,
    name: def.name,
    short: def.name,
    level,
    maxLevel: def.maxLevel,
    status: maxed ? 'maxed' : locked ? 'locked' : cost.every((l) => l.have >= l.need) ? 'ready' : 'short',
    reason: closed ? `Grow the Camp Hut to level ${def.unlockCastle} to open this plot.` : gate && !gate.ok ? gate.message : '',
    lock: closed ? `Hut ${def.unlockCastle}` : '',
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
export function findText(plan: BuildPlan): string {
  const missing = plan.cost.filter((l) => l.have < l.need).map((l) => l.kind);
  if (!missing.length) return '';
  if (missing.length === 2) return 'Chop pines for wood. Shoo trolls for coins.';
  return missing[0] === 'wood' ? 'Chop pines to get wood.' : 'Shoo trolls to get coins.';
}

/** The one thing to build next: corner towers, then empty plots, then the hut, then stronger towers. */
export function nextBuild(state: BuildSnap): BuildPlan | null {
  const open = (p: BuildPlan) => p.status === 'ready' || p.status === 'short';
  const towers = TOWER_SITES.map((s) => buildPlan(state, s)).filter(open);
  const camp = CAMP_SITES.map((s) => buildPlan(state, s)).filter(open);
  return (
    towers.find((p) => p.level === 0) ??
    camp.find((p) => p.level === 0) ??
    camp.find((p) => p.site === 'castle') ??
    towers.sort((a, b) => a.level - b.level)[0] ??
    camp.sort((a, b) => a.level - b.level)[0] ??
    null
  );
}
