import { CAMP_SITES, TOWER_SITES, towerIndex, type BuildPlan, type BuildSite } from './build';
import { CORNER_SIZE, PADS, PAD_SIZE, PLOTS, PLOT_SIZE, TOWER_SLOTS, distPct } from './world';

export type Spot = { x: number; y: number };
export type Pad = Spot & { size: number };

export const ALL_SITES: BuildSite[] = [...CAMP_SITES, ...TOWER_SITES];

/** Where a building or its empty plot stands. */
export function siteAt(site: BuildSite): Spot {
  const i = towerIndex(site);
  return i >= 0 ? TOWER_SLOTS[i] : PLOTS[site as keyof typeof PLOTS];
}

/** The square you stand on to pay: the whole plot while it is empty, then a smaller one in front of the building. */
export function padFor(site: BuildSite, level: number): Pad {
  if (level > 0) return { ...PADS[site as keyof typeof PADS], size: PAD_SIZE };
  return { ...siteAt(site), size: towerIndex(site) >= 0 ? CORNER_SIZE : PLOT_SIZE };
}

export const HALL_PAD: Pad = { ...PADS.store, size: PAD_SIZE };

/** How far the hero's feet are below their middle, in % of the world. */
const FEET = 0.8;
const EDGE = 0.4;

export function onPad(hero: Spot, pad: Pad): boolean {
  const half = pad.size / 2 + EDGE;
  return Math.abs(hero.x - pad.x) <= half && Math.abs(hero.y + FEET - pad.y) <= half;
}

/** The open square the hero stands on. A locked or finished one takes nothing, so it doesn't count. */
export function planUnder(hero: Spot, plans: BuildPlan[]): BuildPlan | undefined {
  return plans.find((p) => (p.status === 'ready' || p.status === 'short') && onPad(hero, padFor(p.site, p.level)));
}

/** Close enough to the Storage Hall to empty your back into it. */
export function nearHall(hero: Spot): boolean {
  return distPct(hero.x, hero.y, PLOTS.store.x, PLOTS.store.y + 1.8) <= 6;
}
