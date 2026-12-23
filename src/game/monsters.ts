import { hordeSize, type Foe } from './combat';

export type MonsterKind = 'troll' | 'goblin' | 'giant';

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

/**
 * Who comes in a group. The first is always trolls alone. From then on two goblins take one troll's place,
 * and a giant another's in a map's last group. Where a `boss` leads the last group, the giant comes one earlier.
 * From map 7 there is a giant in the group before as well.
 */
export function raidParty(map: number, wave: number, cap: number, boss = false): MonsterKind[] {
  const patrol = wave > cap;
  const party: MonsterKind[] = Array.from({ length: hordeSize(map, patrol ? 1 : wave) }, () => 'troll');
  const last = boss ? cap - 1 : cap;
  const giant = map >= MONSTERS.giant.from && (patrol ? (wave - cap) % GIANT_PATROL === 0 : wave === last || (map >= 7 && wave === last - 1));
  if (map >= MONSTERS.goblin.from && wave > 1) party.splice(0, 1, 'goblin', 'goblin');
  if (giant) party.splice(party.lastIndexOf('troll'), 1, 'giant');
  return party;
}

/** Who a hint should warn about: the biggest of them, and whether there is more than one of that kind. */
export function namesOf(foes: Foe[]): { name: string; many: boolean } {
  const kinds: MonsterKind[] = ['giant', 'troll', 'goblin'];
  const kind = kinds.find((k) => foes.some((f) => (f.kind ?? 'troll') === k)) ?? 'troll';
  const many = foes.filter((f) => (f.kind ?? 'troll') === kind).length > 1;
  return { name: many ? MONSTERS[kind].many : MONSTERS[kind].one, many };
}
