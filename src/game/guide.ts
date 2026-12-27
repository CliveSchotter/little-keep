import type { SpotDef } from '../data/campaign';
import type { Action } from './action';
import { CAMP_SITES, TOWER_SITES, buildPlan, nextBuild, paidShare, type BuildPlan, type BuildSnap, type CostLine } from './build';
import { hallPad, padFor, type Pad, type Spot } from './pads';
import type { LevelGoal } from './progress';
import type { Errand } from './quests';
import type { Town } from './town';
import { distPct } from './world';

/** The one thing to do now: a few words a child can read, and where to walk for it. */
export type Now = { say: string; at?: Spot | Pad };

/** Fits the strip on a phone 390 px wide. The tests hold every line to it. */
export const SAY_MAX = 40;

/** While this shows, a hand on the joystick does it. */
export const TEACH = 'Drag the gold circle to walk.';

type Kind = CostLine['kind'];

export type GuideSnap = {
  /** What the big button does from here. */
  act: Action;
  /** Nobody has shown this player how to walk yet. */
  teach: boolean;
  /** Raiders about, and whether any is inside the walls. */
  raid: { name: string; many: boolean; inCamp: boolean } | null;
  /** A tower or a side of the wall that is down. */
  broken: { what: 'tower' | 'wall'; at: Spot } | null;
  /** The unlocked square under the hero, and whether something can go into it now. */
  under: { plan: BuildPlan; canPay: boolean; /** It just finished a level and takes no more until the hero steps off. */ spent: boolean } | null;
  /** The map's place in the woods, while it is what the map waits for. */
  spot: { def: SpotDef; stage: number; cost: CostLine[] } | null;
  /** Hidden gold that Blink can see. */
  hiddenGold: Spot | null;
  errand: Errand | null;
  plan: BuildPlan | null;
  town: Town;
  /** The map only waits for more raids. */
  raidsLeft: boolean;
  carrying: { wood: number; coins: number };
  /** On the Store square with something on the back. */
  unloading: boolean;
  room: { wood: number; coins: number };
  /** Wood anywhere, on your back or in the hall. */
  wood: number;
  farm: boolean;
  /** The nearest pine and the nearest gold mine that is open. */
  pine?: Spot;
  mine?: Spot;
};

/** The first line that is not covered yet. */
const lacking = (cost: CostLine[]) => cost.find((l) => l.have < l.need)?.kind;

/** Where to get more of something. Walking home with a full pack comes first. */
function gather(s: GuideSnap, kind: Kind): Now {
  const store: Now = { say: 'Your pack is full! Go to the Store.', at: hallPad(s.town) };
  if (kind === 'food') return s.farm ? { say: 'Tap the farm to get food.', at: s.town.plots.farm } : { say: 'Build the farm to get food.', at: padFor('farm', 0, s.town) };
  if (kind === 'wood') return s.room.wood > 0 ? { say: 'Walk into a tree to get wood.', at: s.pine } : store;
  if (s.mine) return s.room.coins > 0 ? { say: 'Dig for coins at the gold mine.', at: s.mine } : store;
  // Raids come while you walk about, so there is something to do until then.
  return s.room.wood > 0 ? { say: 'Get wood until trolls bring coins.', at: s.pine } : store;
}

export function nowOf(s: GuideSnap): Now {
  const { act, spot, errand, plan } = s;
  if (s.raid) {
    const { name, many, inCamp } = s.raid;
    const line = (where: string) => `${name} ${many ? 'are' : 'is'} ${where}! Walk to ${many ? 'them' : 'it'}.`;
    const say = line(inCamp ? 'in your camp' : 'coming');
    return { say: say.length > SAY_MAX ? line('in camp') : say };
  }
  if (s.teach) return { say: TEACH };
  if (s.broken) {
    if (act.kind === 'repair') return { say: 'Tap the gold button to repair.' };
    if (s.wood > 0) return { say: `The ${s.broken.what} is broken! Go and fix it.`, at: s.broken.at };
  }
  if (s.unloading) return { say: 'Stand still. Your pack empties!' };
  // Only on the square that is wanted: passing over another one is no reason to change plans.
  if (s.under && s.under.plan.site === plan?.site && !spot && !errand) {
    const { plan: here, canPay, spent } = s.under;
    if (canPay) return { say: spent ? 'Step off the square, then back on.' : 'Stand still. The square fills up!' };
    const kind = lacking(here.cost);
    if (kind) return gather(s, kind);
  }

  if (errand?.first) return act.kind === 'quest' ? { say: 'Tap the gold button to start!' } : { say: 'Old Quill has a quest! Go to him.', at: errand.at };
  if (spot) {
    if (act.kind === 'spot') return { say: 'Stand still. The square fills up!' };
    const kind = spot.stage === 1 ? lacking(spot.cost) : undefined;
    if (kind) return gather(s, kind);
    return { say: spot.def.now[spot.stage], at: spot.stage === 0 ? spot.def : (spot.def.pad ?? s.town.home) };
  }
  if (s.hiddenGold) return { say: 'Blink sees gold! Chop the ringed trees.', at: s.hiddenGold };
  if (errand) {
    const name = errand.title.replace(/^Invite /, '');
    if (errand.at) {
      if (act.kind === 'quest' || act.kind === 'meet') return { say: 'Tap the gold button!' };
      return { say: errand.hero ? `You can invite ${name}! Go to ${name}.` : 'Quest time! Go to the red flag.', at: errand.at };
    }
    const kind = lacking(errand.cost);
    if (!kind) return { say: 'Finish quests to get more stars.' };
    const line = errand.cost.find((l) => l.kind === kind)!;
    // Friends are paid from the hall, so what is on your back has to go in first.
    const back = errand.hero && kind !== 'food' ? s.carrying[kind] : 0;
    if (back > 0 && line.have + back >= line.need) return { say: `Put your ${kind} in the Store.`, at: hallPad(s.town) };
    return gather(s, kind);
  }
  if (!plan) return { say: s.raidsLeft ? 'More trolls are coming. Get ready!' : 'All done! Play as you like.' };
  if (plan.status === 'ready') return { say: `${plan.level ? 'Upgrade' : 'Build'}: go to the gold square!`, at: padFor(plan.site, plan.level, s.town) };
  return gather(s, lacking(plan.cost) ?? 'wood');
}

/**
 * What to build next. What the map asks for goes first, with whatever has to come before it,
 * and only then what is merely nice to have.
 */
export function nextForGoals(state: BuildSnap, left: Pick<LevelGoal, 'id'>[], town?: Town, hero?: Spot): BuildPlan | null {
  const open = (p: BuildPlan) => p.status === 'ready' || p.status === 'short';
  const away = (p: BuildPlan) => {
    if (!town || !hero) return 0;
    const pad = padFor(p.site, p.level, town);
    return distPct(hero.x, hero.y, pad.x, pad.y);
  };
  const tower = () =>
    TOWER_SITES.map((site) => buildPlan(state, site))
      .filter(open)
      // The one furthest behind, of those the one already started, and then the closest.
      .sort((a, b) => a.level - b.level || paidShare(b) - paidShare(a) || away(a) - away(b))[0];
  const hut = () => {
    const plan = buildPlan(state, 'castle');
    return open(plan) ? plan : tower();
  };
  for (const { id } of left) {
    const site = CAMP_SITES.find((s) => s === id);
    if (site && site !== 'castle') {
      const plan = buildPlan(state, site);
      const step = open(plan) ? plan : hut();
      if (step) return step;
    }
    const step = id === 'castle' ? hut() : id === 'wall' || id === 'towers' ? (tower() ?? hut()) : undefined;
    if (step) return step;
  }
  return nextBuild(state);
}
