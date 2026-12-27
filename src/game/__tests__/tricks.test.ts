import { LEVELS } from '../../data/campaign';
import type { Foe } from '../combat';
import { MONSTERS, makeFoe, newsOf, raidParty } from '../monsters';
import { blocksOf, stepRound } from '../terrain';
import { inRing, landOf, townOf } from '../town';
import { DIG_MS, FREEZE_EVERY_MS, FREEZE_MS, castFrost, comeUp, digging, hidden, lookFor, newFoeOn, shielded, splitUp, startDig } from '../tricks';
import { landArrow, towerTarget, type TowerShot } from '../towers';

const at = { x: 30, y: 30 };

describe('new enemies', () => {
  it('come one on each map after the first, and stay from then on', () => {
    expect(LEVELS.map((l) => newFoeOn(l.n))).toEqual([
      undefined, 'goblin', 'kobold', 'giant', 'imp', 'slime', 'wisp', 'hobgoblin', 'wolf', 'shaman',
    ]);
    for (const { n, hordes: cap } of LEVELS) {
      const kinds = Array.from({ length: cap }, (_, i) => raidParty(n, i + 1, cap)).flat();
      for (const kind of kinds) expect(MONSTERS[kind].from).toBeLessThanOrEqual(n);
      const fresh = newFoeOn(n);
      if (fresh) expect({ n, fresh, comes: kinds.includes(fresh) }).toEqual({ n, fresh, comes: true });
      expect(raidParty(n, 1, cap).every((k) => k === 'troll')).toBe(true);
    }
  });

  it('are told by their own news', () => {
    expect(newsOf(['troll', 'giant', 'imp'], 5)).toBe(MONSTERS.imp.news);
    expect(newsOf(['troll'], 5)).toBeUndefined();
  });
});

describe('what they can do', () => {
  it('kobolds dig under the camp wall and come up inside', () => {
    const { ring } = townOf(3);
    const kobold = makeFoe('kobold', 3, 'k', { x: 50, y: ring.t - 0.6 });
    expect(startDig(makeFoe('troll', 3, 't', at), 0, 0)).toBeNull();
    const down = startDig(kobold, 0, 1000)!;
    expect(digging(down, 1000 + DIG_MS - 1)).toBe(true);
    expect(comeUp(down, ring, 1500)).toBe(down);
    const up = comeUp(down, ring, 1000 + DIG_MS);
    expect(inRing(ring, up)).toBe(true);
    expect(digging(up, 1000 + DIG_MS)).toBe(false);
  });

  it('a slime splits once, and its small ones do not', () => {
    const slime: Foe = { ...makeFoe('slime', 6, 's', at), hp: 0 };
    const [big, ...small] = splitUp([slime], 6);
    expect(big.split).toBe(true);
    expect(small.map((f) => [f.kind, f.hp > 0])).toEqual([['slimelet', true], ['slimelet', true]]);
    const all = [big, ...small.map((f) => ({ ...f, hp: 0 }))];
    expect(splitUp(all, 6)).toBe(all);
  });

  it('a wisp is out of sight until a hero is near, and stays seen', () => {
    const wisp = makeFoe('wisp', 7, 'w', at);
    expect(hidden(wisp)).toBe(true);
    expect(hidden(lookFor([wisp], { x: 60, y: 60 })[0])).toBe(true);
    const [seen] = lookFor([wisp], { x: 34, y: 33 });
    expect(hidden(seen)).toBe(false);
    expect(hidden(lookFor([seen], { x: 90, y: 90 })[0])).toBe(false);
  });

  it('a hobgoblin’s shield stops arrows, and archers pick somebody else if they can', () => {
    const hob = makeFoe('hobgoblin', 8, 'h', at);
    const troll = makeFoe('troll', 8, 't', { x: 32, y: 30 });
    expect(shielded(hob)).toBe(true);
    const shot = { foe: 'h', level: 4, at: 0, tower: 0, from: at, ...at } as TowerShot;
    expect(landArrow([hob], shot, 8).foes[0].hp).toBe(hob.hp);
    expect(towerTarget({ i: 0, x: 29, y: 30 }, 4, 46, [hob, troll])?.id).toBe('t');
  });

  it('a shaman freezes one tower at a time, for a while', () => {
    const shaman = makeFoe('shaman', 10, 's', at);
    const towers = [{ i: 0, x: 33, y: 30 }, { i: 1, x: 36, y: 30 }, { i: 2, x: 90, y: 90 }];
    const first = castFrost([shaman], towers, {}, 1000);
    expect(first.froze).toEqual([0]);
    expect(castFrost(first.foes, towers, { 0: 1000 + FREEZE_MS }, 2000).froze).toEqual([]);
    expect(castFrost(first.foes, towers, {}, 1000 + FREEZE_EVERY_MS).froze).toEqual([0]);
    expect(castFrost([{ ...shaman, x: 60, y: 60 }], towers, {}, 1000).froze).toEqual([]);
  });
});

describe('water and rocks', () => {
  it('are walked round, by heroes and raiders alike', () => {
    for (const { n } of LEVELS) {
      const blocks = blocksOf(n);
      const { centre } = landOf(n);
      for (const start of [{ x: 6, y: 8 }, { x: 94, y: 12 }, { x: 14, y: 93 }, { x: 93, y: 90 }, { x: 6, y: 50 }, { x: 95, y: 52 }]) {
        let p = start;
        let steps = 0;
        while (Math.hypot(centre.x - p.x, centre.y - p.y) > 1 && steps++ < 2000) {
          const d = Math.hypot(centre.x - p.x, centre.y - p.y);
          p = stepRound(blocks, p, { x: p.x + ((centre.x - p.x) / d) * 0.2, y: p.y + ((centre.y - p.y) / d) * 0.2 });
          for (const b of blocks) expect(Math.hypot((p.x - b.x) / b.rx, (p.y - b.y) / b.ry)).toBeGreaterThan(0.98);
        }
        expect({ n, start, arrives: steps < 2000 }).toEqual({ n, start, arrives: true });
      }
    }
  });

  it('are nowhere the hero has to stand', () => {
    for (const { n, map } of LEVELS) {
      const land = landOf(n);
      const spots = [land.home, land.flag, land.mine, ...land.posts, ...land.court, map.mine, ...(map.spot ? [map.spot.pad ?? map.spot] : []), { x: land.gate, y: land.ring.b }];
      for (const b of blocksOf(n)) for (const p of spots) expect({ n, p, b, clear: Math.hypot((p.x - b.x) / b.rx, (p.y - b.y) / b.ry) > 1 }).toEqual({ n, p, b, clear: true });
    }
  });
});
