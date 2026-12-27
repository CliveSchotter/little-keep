import type { BuildingId } from '../../data/types';
import { CAMP_SITES, onMap } from '../build';
import { ALL_SITES, hallPad, onPad, padFor, siteAt } from '../pads';
import { nearRoad } from '../terrain';
import { inRing, townOf, type PlotId } from '../town';
import { forestOf } from '../forest';
import { currentLevel, storyWaits } from '../progress';
import { SCENE_AFTER, STONE, STONE_SCENE, sceneDue, stoneStands, type SceneState } from '../scenes';
import { CORNER_SIZE, PAD_SIZE, PLOT_SIZE } from '../world';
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
  if (level.winBuildings?.castle) for (let i = 0; i < 4; i++) game().payInto(`tower-${i}`, true);
  for (const site of CAMP_SITES) if ((level.winBuildings?.[site as BuildingId] ?? 0) > game().buildingLevels[site as BuildingId]) game().payInto(site, true);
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
    expect(stoneStands(game())).toBe(false);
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

  it('keeps its beats in order, with room for each of Old Quill’s lines', () => {
    const t = STONE_SCENE;
    expect(Object.keys(lines)).toEqual(['scene-stone-1', 'scene-stone-2', 'scene-stone-3']);
    // The stone is up before the view goes close, and the view is close before the sword moves.
    expect(t.rise[0]).toBeLessThan(t.rise[1]);
    expect(t.rise[1]).toBeLessThanOrEqual(t.close[0]);
    expect(t.close[1]).toBeLessThanOrEqual(t.pull[0]);
    // It comes free with the flash, hangs, goes back, and only then does the view leave it.
    expect(t.pull[1]).toBe(t.flash);
    expect(t.raise[0]).toBe(t.flash);
    expect(t.raise[1]).toBeLessThan(t.settle[0]);
    expect(t.settle[1]).toBeLessThanOrEqual(t.wide[0]);
    expect(t.wide[1]).toBeLessThanOrEqual(t.name[0]);
    expect(t.name[1]).toBeLessThanOrEqual(t.dusk);
    expect(t.dusk).toBeLessThan(t.end);
    expect(t.end).toBeLessThanOrEqual(24);
    // One voice, so a line ends before the next begins.
    expect(t.line1[1]).toBeLessThanOrEqual(t.line2[0] - 0.5);
    expect(t.line2[1]).toBeLessThanOrEqual(t.line3[0] - 0.4);
    expect(t.line3[1]).toBeLessThanOrEqual(t.dusk);
  });
});

describe('where the dragon stone stands', () => {
  type Box = { l: number; r: number; t: number; b: number };
  const around = (p: { x: number; y: number }, w: number, h = w): Box => ({ l: p.x - w / 2, r: p.x + w / 2, t: p.y - h / 2, b: p.y + h / 2 });
  const apart = (a: Box, b: Box) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
  // The scene plays on map 4, without and with the mine yard.
  const towns = [townOf(4), townOf(4, [0])];
  const { stone: at, stand, flag, home, court, gate } = towns[0];
  /** The whole picture, sword and all. A little of it lies below the point it stands on (FOOT in StoneScene.tsx). */
  const stone: Box = { l: at.x - STONE.w / 2, r: at.x + STONE.w / 2, t: at.y - STONE.h * 0.91, b: at.y + STONE.h * 0.09 };
  const sites = ALL_SITES.filter((s) => onMap(s, 4));

  it('is off every plot, built or empty, and every square', () => {
    for (const town of towns) {
      for (const site of sites) {
        const width = town.plots[site as PlotId]?.w ?? 0;
        const plot = around(siteAt(site, town), Math.max(width, PLOT_SIZE, CORNER_SIZE));
        expect({ site, apart: apart(stone, plot) }).toEqual({ site, apart: true });
        for (const built of [0, 1, 2, 3]) {
          const pad = padFor(site, built, town);
          expect({ site, built, apart: apart(stone, around(pad, pad.size)) }).toEqual({ site, built, apart: true });
        }
      }
      expect(apart(stone, around(hallPad(town), PAD_SIZE))).toBe(true);
      // The Storage Hall is no building site, so it is not among `sites`.
      expect(apart(stone, around(town.plots.store, town.plots.store.w))).toBe(true);
    }
    for (const pad of court) expect(apart(stone, around(pad, PAD_SIZE))).toBe(true);
  });

  it('is off Old Quill, the hero’s starting place and the gate, and inside the walls', () => {
    expect(apart(stone, around(flag, flag.w, flag.h))).toBe(true);
    expect(apart(stone, around(home, 3))).toBe(true);
    const { ring } = towns[0];
    expect(apart(stone, around({ x: gate, y: ring.b }, 12, 8))).toBe(true);
    // Clear of the walls themselves, too.
    for (const corner of [{ x: stone.l - 1, y: stone.t - 1 }, { x: stone.r + 1, y: stone.b + 1 }]) expect(inRing(ring, corner)).toBe(true);
  });

  it('is off every road, and has room beside it for the hero to watch from, on no square', () => {
    for (const x of [stone.l + 1, at.x, stone.r - 1]) expect(nearRoad(4, x, at.y)).toBe(false);
    expect(stand.y + 0.8).toBeGreaterThan(at.y);
    expect(Math.hypot(stand.x - at.x, stand.y - at.y)).toBeLessThan(4);
    for (const town of towns) {
      expect(inRing(town.ring, stand)).toBe(true);
      for (const site of sites) for (const built of [0, 1, 2, 3]) expect({ site, built, on: onPad(stand, padFor(site, built, town)) }).toEqual({ site, built, on: false });
      expect(onPad(stand, hallPad(town))).toBe(false);
    }
  });
});
