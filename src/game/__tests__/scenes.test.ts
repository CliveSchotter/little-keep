import { LEVELS } from '../../data/campaign';
import { ALL_SITES, HALL_PAD, onPad, padFor, siteAt } from '../pads';
import { inRing, townOf } from '../town';
import { forestOf } from '../forest';
import { currentLevel, storyWaits } from '../progress';
import { SCENE_AFTER, STONE, STONE_SCENE, STONE_STAND, sceneDue, stoneStands, type SceneState } from '../scenes';
import { CORNER_SIZE, COURT_PADS, FLAG, HOME, PAD_SIZE, PLOTS, PLOT_SIZE } from '../world';
import lines from '../../data/sceneLines.json';
import { useKidsStore } from '../../store/kidsStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const game = () => useKidsStore.getState();
const state = (): SceneState => game();

/** Wins the map being played, only through what the game lets a player do. */
function win() {
  useKidsStore.setState((s) => ({ resources: { ...s.resources, food: 900, wood: 900, coins: 900 } }));
  const level = currentLevel(game());
  for (const id of level.winQuests) game().doQuest(id);
  for (const id of level.winRecruited ?? []) game().recruit(id);
  if (level.winLookout) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
  for (const id of ['castle', 'workshop'] as const) if ((level.winBuildings?.[id] ?? 0) > game().buildingLevels[id]) game().payInto(id, true);
  if ((level.winBuildings?.wall ?? 0) > game().fortLevel) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
  if (level.winRaids) game().countRaids(level.winRaids);
  if (level.winMine) for (const id of forestOf(level.n).mines[0].cover) game().chopTree(id);
  if (level.winSpot) {
    if (game().spotStage === 0) game().advanceSpot();
    if (level.map.spot?.cost) game().paySpot(true);
    else game().advanceSpot();
  }
}

describe('the dragon stone scene', () => {
  beforeEach(() => {
    game().reset();
    game().startGame('Sam');
    game().seeLevels();
  });

  it('is the ending of map 4 and of no other map yet', () => {
    expect(SCENE_AFTER).toEqual({ 4: 'stone' });
  });

  it('plays once when map 4 is won, before its story card', () => {
    for (let n = 1; n <= 3; n++) {
      win();
      expect(sceneDue(state())).toBeUndefined();
      expect(stoneStands(game())).toBe(false);
      game().seeLevels();
    }
    expect(sceneDue(state())).toBeUndefined();
    win();
    expect(sceneDue(state())).toBe('stone');
    expect(stoneStands(game())).toBe(true);

    game().playScene('stone');
    expect(sceneDue(state())).toBeUndefined();
    expect(storyWaits(game())).toBe(true);
    game().endScene();
    expect(game().scene).toBeNull();
    // The card follows, and the scene doesn't start again behind it.
    expect(sceneDue(state())).toBeUndefined();
    expect(storyWaits(game())).toBe(true);

    game().seeLevels();
    expect(game().levelsSeen).toBe(4);
    expect(sceneDue(state())).toBeUndefined();
    expect(stoneStands(game())).toBe(true);
  });

  it('waits while a quest game is open', () => {
    for (let n = 1; n <= 3; n++) {
      win();
      game().seeLevels();
    }
    win();
    expect(sceneDue({ ...state(), playing: 'stone' })).toBeUndefined();
  });

  it('can be watched again later without touching the story', () => {
    for (let n = 1; n <= 5; n++) {
      win();
      game().seeLevels();
    }
    const before = game().levelsSeen;
    game().playScene('stone');
    expect(storyWaits(game())).toBe(true);
    game().endScene();
    expect(game().levelsSeen).toBe(before);
    expect(storyWaits(game())).toBe(false);
    expect(sceneDue(state())).toBeUndefined();
  });

  it('keeps its beats in order, with room for both of Old Quill’s lines', () => {
    const t = STONE_SCENE;
    expect(Object.keys(lines)).toEqual(['scene-stone-1', 'scene-stone-2']);
    expect(t.rise[0]).toBeLessThan(t.rise[1]);
    expect(t.line1[1]).toBeLessThanOrEqual(t.close[0]);
    expect(t.close[1]).toBeLessThanOrEqual(t.moss[0]);
    expect(t.moss[1]).toBeLessThanOrEqual(t.light[0]);
    expect(t.light[1]).toBeLessThanOrEqual(t.wide[0]);
    expect(t.line2[1]).toBeLessThanOrEqual(t.name[0]);
    expect(t.name[1]).toBeLessThanOrEqual(t.dusk);
    expect(t.dusk).toBeLessThan(t.end);
    expect(t.end).toBeLessThanOrEqual(21);
  });
});

describe('where the dragon stone stands', () => {
  type Box = { l: number; r: number; t: number; b: number };
  const around = (p: { x: number; y: number }, w: number, h = w): Box => ({ l: p.x - w / 2, r: p.x + w / 2, t: p.y - h / 2, b: p.y + h / 2 });
  const apart = (a: Box, b: Box) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  /** The whole picture, with the shadow under its foot. */
  const stone: Box = { l: STONE.x - STONE.w / 2, r: STONE.x + STONE.w / 2, t: STONE.y - STONE.h, b: STONE.y + 0.4 };
  const maps = LEVELS.filter((l) => l.n >= 4);
  /** Every town there can be on a map: without and with the mine yard. */
  const towns = (n: number) => [townOf(n), townOf(n, [0])];

  /**
   * The dirt tracks painted on the ground (scripts/build-ground.py), measured on the picture, in % of the world.
   * Half the maps show the ground mirrored, so each track is here both ways round.
   */
  const TRACKS: Box[] = [
    { l: 37, r: 59, t: 34.5, b: 38.5 },
    { l: 44, r: 48.5, t: 34.5, b: 64 },
    { l: 40, r: 64, t: 46, b: 50.5 },
    { l: 46, r: 58, t: 48, b: 57 },
    { l: 40, r: 64, t: 56, b: 60.5 },
    { l: 45, r: 55, t: 57, b: 68 },
  ].flatMap((box) => [box, { ...box, l: 100 - box.r, r: 100 - box.l }]);

  it('is off every plot, built or empty, and every square, on every map from 4 on', () => {
    for (const { n } of maps) {
      for (const town of towns(n)) {
        for (const site of ALL_SITES) {
          const camp = PLOTS[site as keyof typeof PLOTS] as { w: number } | undefined;
          const plot = around(siteAt(site, town), Math.max(camp?.w ?? 0, PLOT_SIZE, CORNER_SIZE));
          expect({ n, site, apart: apart(stone, plot) }).toEqual({ n, site, apart: true });
          for (const built of [0, 1, 2, 3]) {
            const pad = padFor(site, built, town);
            expect({ n, site, built, apart: apart(stone, around(pad, pad.size)) }).toEqual({ n, site, built, apart: true });
          }
        }
      }
    }
    expect(apart(stone, around(HALL_PAD, HALL_PAD.size))).toBe(true);
    for (const pad of COURT_PADS) expect(apart(stone, around(pad, PAD_SIZE))).toBe(true);
  });

  it('is off Old Quill, the hero’s starting place and the gate, and inside the walls', () => {
    expect(apart(stone, around(FLAG, FLAG.w, FLAG.h))).toBe(true);
    expect(apart(stone, around(HOME, 3))).toBe(true);
    for (const { n } of maps) {
      for (const { ring } of towns(n)) {
        expect(apart(stone, around({ x: 50, y: ring.b }, 12, 8))).toBe(true);
        // Clear of the walls themselves, too.
        for (const corner of [{ x: stone.l - 1.5, y: stone.t - 1.5 }, { x: stone.r + 1.5, y: stone.b + 1.5 }]) expect(inRing(ring, corner)).toBe(true);
      }
    }
  });

  it('is off every path: the camp’s dirt tracks, each map’s trail and its place in the woods', () => {
    for (const track of TRACKS) expect({ track, apart: apart(stone, track) }).toEqual({ track, apart: true });
    for (const { n, map } of maps) {
      for (const p of map.trail) expect({ n, p, apart: apart(stone, around(p, 4.6)) }).toEqual({ n, p, apart: true });
      if (map.spot) expect(apart(stone, around(map.spot, map.spot.w * 1.7))).toBe(true);
    }
  });

  it('has room beside it for the hero to watch from, on no square', () => {
    expect(STONE_STAND.y + 0.8).toBeGreaterThan(STONE.y);
    expect(Math.hypot(STONE_STAND.x - STONE.x, STONE_STAND.y - STONE.y)).toBeLessThan(4);
    for (const { n } of maps) {
      for (const town of towns(n)) {
        expect(inRing(town.ring, STONE_STAND)).toBe(true);
        for (const site of ALL_SITES) for (const built of [0, 1, 2, 3]) expect({ n, site, built, on: onPad(STONE_STAND, padFor(site, built, town)) }).toEqual({ n, site, built, on: false });
      }
    }
    expect(onPad(STONE_STAND, HALL_PAD)).toBe(false);
  });
});
