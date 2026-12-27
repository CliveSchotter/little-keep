import { hordeSize, type Foe } from './combat';
import type { Trick } from './tricks';

export type MonsterKind = 'troll' | 'goblin' | 'kobold' | 'giant' | 'imp' | 'slime' | 'slimelet' | 'wisp' | 'hobgoblin' | 'wolf' | 'shaman';

export type Monster = {
  /** One of them, and more than one, as they start a sentence. */
  one: string;
  many: string;
  /** The first map it comes on. */
  from: number;
  /** Health, as a part of what a troll has on the same map. */
  hp: number;
  /** How many times a troll's pace. */
  pace: number;
  /** How many times a troll's height. */
  size: number;
  /** Its half width beyond a troll's, in % of the world: heroes reach it, and it stops at a tower, that much sooner. */
  bulk: number;
  /** What one bash takes off a wall, a tower or a building. */
  bash: number;
  coins: number;
  xp: number;
  /** What it grabs when it gets into the hut. */
  takes: 'wood' | 'coins';
  /** See `tricks.ts`. */
  trick?: Trick;
  /** Said when the first of them on a map set off. */
  news?: string;
};

export const MONSTERS: Record<MonsterKind, Monster> = {
  troll: { one: 'A troll', many: 'Trolls', from: 1, hp: 1, pace: 1, size: 1, bulk: 0, bash: 1, coins: 8, xp: 4, takes: 'wood' },
  goblin: {
    one: 'A goblin', many: 'Goblins', from: 2, hp: 0.5, pace: 1.7, size: 0.86, bulk: 0, bash: 1, coins: 4, xp: 3, takes: 'coins',
    news: 'Goblins! They are quick, and they love shiny coins.',
  },
  giant: {
    one: 'A giant', many: 'Giants', from: 4, hp: 4, pace: 0.62, size: 2, bulk: 1.6, bash: 3, coins: 18, xp: 14, takes: 'wood',
    news: 'Thud, thud, thud! A giant is coming. Shoo it before it reaches the wall!',
  },
  kobold: {
    one: 'A kobold', many: 'Kobolds', from: 3, hp: 0.8, pace: 1.1, size: 0.9, bulk: 0, bash: 1, coins: 7, xp: 5, takes: 'coins', trick: 'dig',
    news: 'Kobolds! They dig under the wall. Shoo them while they dig.',
  },
  imp: {
    one: 'An imp', many: 'Imps', from: 5, hp: 0.5, pace: 1.4, size: 0.95, bulk: 0, bash: 1, coins: 6, xp: 5, takes: 'coins', trick: 'fly',
    news: 'Imps! They fly right over the wall. Your archers can hit them.',
  },
  slime: {
    one: 'A slime', many: 'Slimes', from: 6, hp: 0.8, pace: 0.8, size: 0.95, bulk: 0, bash: 1, coins: 4, xp: 4, takes: 'wood', trick: 'split',
    news: 'Bog slimes! Shoo a big one and it splits into two small ones.',
  },
  slimelet: { one: 'A slime', many: 'Slimes', from: 6, hp: 0.3, pace: 1.2, size: 0.55, bulk: 0, bash: 1, coins: 2, xp: 2, takes: 'wood' },
  wisp: {
    one: 'A wisp', many: 'Wisps', from: 7, hp: 0.6, pace: 1.1, size: 0.95, bulk: 0, bash: 1, coins: 8, xp: 6, takes: 'coins', trick: 'hide',
    news: 'Wisps! You only see them when you are close. Look around your camp.',
  },
  hobgoblin: {
    one: 'A hobgoblin', many: 'Hobgoblins', from: 8, hp: 1.4, pace: 0.85, size: 1.15, bulk: 0.3, bash: 2, coins: 11, xp: 8, takes: 'wood', trick: 'shield',
    news: 'Hobgoblins! Arrows bounce off their shields, so shoo them yourself.',
  },
  wolf: {
    one: 'A wolf', many: 'Wolves', from: 9, hp: 0.5, pace: 2.1, size: 0.95, bulk: 0, bash: 1, coins: 5, xp: 4, takes: 'wood',
    news: 'Frost wolves! They are fast, and they come in pairs.',
  },
  shaman: {
    one: 'A shaman', many: 'Shamans', from: 10, hp: 1.1, pace: 0.75, size: 1.15, bulk: 0.2, bash: 1, coins: 13, xp: 9, takes: 'coins', trick: 'freeze',
    news: 'A frost shaman! It freezes your towers, so shoo it first.',
  },
};

/** Trolls saved before there were others have no kind. */
export function monsterOf(foe: Pick<Foe, 'kind'>): Monster {
  return MONSTERS[foe.kind ?? 'troll'] ?? MONSTERS.troll;
}

/** Health of a troll: 3 on the first map, and about three more every four maps. */
export function trollHp(map: number): number {
  return Math.round(3 + 0.75 * (Math.max(1, map) - 1));
}

export function monsterHp(kind: MonsterKind, map: number): number {
  return Math.max(1, Math.round(trollHp(map) * MONSTERS[kind].hp));
}

export function makeFoe(kind: MonsterKind, map: number, id: string, at: { x: number; y: number }): Foe {
  const hp = monsterHp(kind, map);
  return { id, x: at.x, y: at.y, coins: MONSTERS[kind].coins, hp, max: hp, nextBash: 0, ...(kind === 'troll' ? {} : { kind }) };
}

/** How far a foe's edge is from a point, in % of the world. */
export function edgeDist(p: { x: number; y: number }, foe: Pick<Foe, 'x' | 'y' | 'kind'>): number {
  return Math.max(0, Math.hypot(p.x - foe.x, p.y - foe.y) - monsterOf(foe).bulk);
}

/** After the groups a map sends, every so many patrols bring a giant. */
const GIANT_PATROL = 3;

/** Kinds that take one troll's place, in the order the maps bring them. Two of the small quick ones come for one troll. */
const GUESTS: MonsterKind[] = ['kobold', 'imp', 'slime', 'wisp', 'hobgoblin', 'wolf', 'shaman'];
const PAIRS: MonsterKind[] = ['wolf'];

/** The new kind of a map comes in every group after the first, and with it one kind from an earlier map, in turns. */
function guestsOf(map: number, wave: number): MonsterKind[] {
  const known = GUESTS.filter((k) => MONSTERS[k].from < map);
  const fresh = GUESTS.filter((k) => MONSTERS[k].from === map);
  return [...fresh, ...(known.length ? [known[known.length - 1 - (wave % known.length)]] : [])];
}

/**
 * Who comes in a group. The first is always trolls alone. From then on two goblins take one troll's place, the map's
 * `guestsOf` theirs, and a giant another's in a map's last group. Where a `boss` leads the last group, the giant comes
 * one earlier. From map 7 there is a giant in the group before as well.
 */
export function raidParty(map: number, wave: number, cap: number, boss = false): MonsterKind[] {
  const patrol = wave > cap;
  const party: MonsterKind[] = Array.from({ length: hordeSize(map, patrol ? 1 : wave) }, () => 'troll');
  const last = boss ? cap - 1 : cap;
  const giant = map >= MONSTERS.giant.from && (patrol ? (wave - cap) % GIANT_PATROL === 0 : wave === last || (map >= 7 && wave === last - 1));
  const swap = (...kinds: MonsterKind[]) => {
    const i = party.lastIndexOf('troll');
    if (i >= 0) party.splice(i, 1, ...kinds);
  };
  if (giant) swap('giant');
  if (wave > 1) {
    for (const kind of guestsOf(map, wave)) swap(...(PAIRS.includes(kind) ? [kind, kind] : [kind]));
    if (map >= MONSTERS.goblin.from) swap('goblin', 'goblin');
  }
  return party;
}

/** What to say when kinds come that this player has not met since the field opened: the map's own first, then the biggest. */
export function newsOf(fresh: MonsterKind[], map: number): string | undefined {
  const told = fresh.filter((k) => MONSTERS[k].news);
  const best = told.find((k) => MONSTERS[k].from === map) ?? told.sort((a, b) => MONSTERS[b].size - MONSTERS[a].size)[0];
  return best && MONSTERS[best].news;
}

/** Who a hint should warn about: the biggest of them, and whether there is more than one of that kind. */
export function namesOf(foes: Foe[]): { name: string; many: boolean } {
  const kinds: MonsterKind[] = ['giant', 'shaman', 'hobgoblin', 'troll', 'kobold', 'slime', 'wisp', 'imp', 'wolf', 'goblin', 'slimelet'];
  const kind = kinds.find((k) => foes.some((f) => (f.kind ?? 'troll') === k)) ?? 'troll';
  const many = foes.filter((f) => (f.kind ?? 'troll') === kind).length > 1;
  return { name: many ? MONSTERS[kind].many : MONSTERS[kind].one, many };
}
