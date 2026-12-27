import { CAMP_SITES, OUTPOST_SITES, TOWER_SITES, outpostIndex, towerIndex, type BuildPlan, type BuildSite } from './build';
import { CORNER_SIZE, PAD_SIZE, PLOT_SIZE, distPct } from './world';
import type { Land, PlotId, Town } from './town';

export type Spot = { x: number; y: number };
export type Pad = Spot & { size: number };

export const ALL_SITES: BuildSite[] = [...CAMP_SITES, ...TOWER_SITES, ...OUTPOST_SITES];

/** Where a building or its empty plot stands. Only for those this town has, see `onMap`. */
export function siteAt(site: BuildSite, town: Town): Spot {
  const i = towerIndex(site);
  const post = outpostIndex(site);
  if (post >= 0) return { x: town.posts[post].x, y: town.posts[post].y };
  return i >= 0 ? town.slots[i] : (town.plots[site as PlotId] ?? town.plots.castle);
}

/** The square you stand on to pay: the whole plot while it is empty, then a smaller one in front of the building. */
export function padFor(site: BuildSite, level: number, town: Town): Pad {
  const pad = fullPad(site, level, town);
  return { ...pad, size: pad.size * town.scale };
}

function fullPad(site: BuildSite, level: number, town: Town): Pad {
  const i = towerIndex(site);
  if (outpostIndex(site) >= 0) return { ...siteAt(site, town), size: CORNER_SIZE };
  if (level <= 0) return { ...siteAt(site, town), size: i >= 0 ? CORNER_SIZE : PLOT_SIZE };
  if (i < 0) return { ...(town.pads[site as PlotId] ?? town.pads.castle), size: PAD_SIZE };
  // Outside the ring, so the walls never run through it. The south east one stands higher: a mine yard's wall can start below it.
  const at = town.slots[i];
  return { x: at.x + (i % 2 ? 3.7 : -3.7), y: at.y + (i === 3 ? -2.6 : 0.9), size: PAD_SIZE };
}

/** At its biggest. Once the camp has opened up it is drawn smaller, but still takes from all of this. */
export function hallPad(land: Land): Pad {
  return { ...land.pads.store, size: PAD_SIZE };
}

/** How far the hero's feet are below their middle, in % of the world. */
const FEET = 0.8;
const EDGE = 0.4;

export function onPad(hero: Spot, pad: Pad): boolean {
  const half = pad.size / 2 + EDGE;
  return Math.abs(hero.x - pad.x) <= half && Math.abs(hero.y + FEET - pad.y) <= half;
}

/** The open square the hero stands on. A locked or finished one takes nothing, so it doesn't count. */
export function planUnder(hero: Spot, plans: BuildPlan[], town: Town): BuildPlan | undefined {
  return plans.find((p) => (p.status === 'ready' || p.status === 'short') && onPad(hero, padFor(p.site, p.level, town)));
}

/** Close enough to the Storage Hall to empty your back into it, or on its square beside it. */
export function nearHall(hero: Spot, land: Land): boolean {
  const { store } = land.plots;
  return onPad(hero, hallPad(land)) || distPct(hero.x, hero.y, store.x, store.y + 1.8) <= 6;
}
