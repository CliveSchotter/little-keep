import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  type ImageSourcePropType,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { wakeClips } from '../audio/clip';
import { playSound } from '../audio/effects';
import type { SpotDef } from '../data/campaign';
import { HEROES } from '../data/catalog';
import type { SoundName } from '../data/sounds';
import type { BuildingId, HeroId } from '../data/types';
import { HALL_ART } from '../data/buildingArt';
import { HERO_ART } from '../data/heroArt';
import { canPay, nextAction, type Action } from '../game/action';
import { CAMP_SITES, buildPlan, findText, onMap, type BuildSite, campMineFound, outpostIndex, outpostRank } from '../game/build';
import { collectYield } from '../game/economy';
import {
  BASH_MS,
  BASH_REACH,
  BOSS_HP,
  clampToWalls,
  maxBuildingHp,
  maxTowerHp,
  maxWallEdgeHp,
  type Foe,
} from '../game/combat';
import { CREATURE_WAITS_MS, FIND_COINS, WOOD_DIE, chopRoll, creatureOf, jumpsOutAt, pineRolls, pineSurprises } from '../game/chopLuck';
import { forestOf, goalTree, nearestTree, pineById, treeOnWalk, type ForestPine } from '../game/forest';
import { wallRank } from '../game/keep';
import { ALL_SITES, hallPad, nearHall, onPad, padFor, planUnder, siteAt, type Pad } from '../game/pads';
import { inRing, inWalls, openYards, townOf, type PlotId } from '../game/town';
import { blocksOf, stepRound } from '../game/terrain';
import { FREEZE_MS, castFrost, comeUp, digging, flies as isFlying, hidden, lookFor, splitUp, startDig } from '../game/tricks';
import { pace, towerExtra, woodHeals } from '../game/perks';
import { errandOf, heldBlock } from '../game/quests';
import { QUILL_ART } from '../data/questArt';
import { TEACH, nextForGoals, nowOf } from '../game/guide';
import { edgeDist, makeFoe, monsterOf, namesOf, newsOf, raidParty, type MonsterKind } from '../game/monsters';
import { nextRaidDelay, raidsOut, spreadOut, trollMarks } from '../game/raids';
import { helpersFor, hurtParts, opensGate, stepHelpers, type Helper } from '../game/helpers';
import { campaignComplete, currentLevel, levelGoals, mapReached, storyWaits, farGoldFound } from '../game/progress';
import { repairParts, repairWood, type RepairTarget } from '../game/repair';
import { XP, dazeMs, hitList, hitMs, hitPower, hurt, levelOf, mendHp, reachExtra, sweepExtra } from '../game/heroes';
import {
  PLOT_SIZE,
  CHOP_REACH,
  CORNER_SIZE,
  HORDE_SPEED,
  MAP,
  carryLoad,
  carryRoom,
  fullText,
  DESTACK_MS,
  FLY_MS,
  MAGNET_REACH,
  mineIsOpen,
  digCoins,
  MINE_COOL_MS,
  MINE_MS,
  MINE_REACH,
  PAY_MS,
  PICK_REACH,
  STACK_MS,
  STAND_MS,
  cellKey,
  distPct,
  spawnEdge,
  startRevealed,
  tileOf,
  walkSpeed,
  type MineDef,
} from '../game/world';
import { TOWER_GAP, TOWER_SHOT_MS, landArrow, nextTowerShot, roundTower, towerRange, towerTarget, type TowerShot } from '../game/towers';
import { STONE, sceneDue, stoneStands } from '../game/scenes';
import { RUNE_DAZE_MS, gateOpen, gateways, nextWall, runesFlash, thornPrick, wallBash, wallLook, wallPoint, wallRuns, wallSides } from '../game/walls';
import { packMax, useKidsStore, useProgress, type KidsState } from '../store/kidsStore';
import { colors, fonts, HOLD_STILL } from '../theme/theme';
import { Arrow, IDLE_MS, Sprite, Troll } from './Actor';
import { ActionButton } from './ActionButton';
import { BuildSpot } from './BuildSpot';
import { GuardTower, TOWER_H, TOWER_LIFT, TOWER_W, TowerArrow, aimFrom } from './GuardTower';
import { FillPad, HallPad, PayTag, SpotPad } from './FillPad';
import { KITTEN_ART, SPOT_ART } from '../data/storyArt';
import { SPOT_RISE, canPaySpot, onSpotPad, spotBase, spotCost, spotOf, spotReady } from '../game/spots';
import { Backpack } from './Backpack';
import { FieldSheet, type FieldTarget } from './FieldSheet';
import { FALL_MS, FOREST_FLOOR, FallingPine, Pine, pineHides, pineInView, pineTapped } from './Forest';
import { FlyingPiece, type Fly } from './FlyingPiece';
import { Ground } from './Ground';
import { GuideStrip, STRIP_PX } from './GuideStrip';
import { TreeFind, useCardVoice } from './TreeFind';
import { CampHelper } from './CampHelper';
import { Gate } from './Gate';
import { HeroLevelTag, LevelUpBurst } from './HeroLevel';
import { HeroPortrait } from './HeroPortrait';
import { Joystick } from './Joystick';
import { FieldScale, nameSize } from './label';
import { Baker } from './Baker';
import { QuillCamp } from './Quill';
import { DRAGONFIRE, dragonfire, fireCharge, hasDragonfire, swordOut } from '../game/sword';
import { FireButton, FireRing, KeeperHero } from './KeeperSword';
import { DragonStone, SceneHero, StoneSceneField, stoneShot } from './StoneScene';
import { TrollMarkers } from './TrollMarkers';
import { DOOR_POST, WallSide } from './WallSide';
import { Weather } from './Weather';

const MINE_ART = require('../../assets/game/mine.png') as ImageSourcePropType;
const CAMP_ICON = require('../../assets/game/tabs/camp.png') as ImageSourcePropType;

const TILE_SCALE = 1.12;
const RUNE_FLASH_MS = 450;
const COLLECT_WAIT_MS = 4000;
const HERO_SIZE = 64;
/** How far below the hero's middle their feet are, in px. Trunks above that line paint behind. */
const HERO_FEET = 16;
/** Taps on a tower land anywhere on it. */
const TOWER_TAP = 92;
/** The least a square takes taps on, in px on the screen. */
const PAD_TAP = 52;
const MINE_SIZE = 72;
const TROLL_SIZE = 56;
const TAP_SLOP = 12;
const REACH = 4.4;
/** Close enough to pick something up out in the woods. */
const FIND_REACH = 5;
const BOW_REACH = 7.2;
/** This close to a tower, the ring of its range shows. */
const NEAR_TOWER = 7;
const STICK_MAX = 48;
const CHOP_MS = 520;
/** A small pine gives less wood, so it falls faster. */
const SMALL_CHOP_MS = 260;
const chopMs = (pine: ForestPine) => (pine.main ? CHOP_MS : SMALL_CHOP_MS);
const FOE_SAVE_MS = 1000;

/** A sound of the field, unless the player has turned sound off. */
function sound(name: SoundName) {
  if (useKidsStore.getState().sound) playSound(name);
}

/** The trolls that stay at a place in the woods, standing around it. */
function guardsOf(spot: SpotDef, n: number): Foe[] {
  return Array.from({ length: spot.guards ?? 0 }, (_, i) => {
    const a = (i / (spot.guards ?? 1)) * Math.PI * 2 + 0.5;
    const at = { x: spot.x + Math.cos(a) * spot.w * 0.42, y: spot.y + Math.sin(a) * spot.w * 0.28 };
    return { ...makeFoe('troll', n, `g${n}-${i}`, at), coins: 6, still: true };
  });
}

const WEAPON: Record<HeroId, string> = {
  pip: '⚔️',
  mira: '🏹',
  blink: '✨',
  nana: '💖',
};
const DOES: Record<Exclude<Action['kind'], 'build' | 'spot' | 'fight' | 'idle'>, { glyph: string; label: string }> = {
  store: { glyph: '📦', label: 'Store' },
  mine: { glyph: '⛏️', label: 'Mine' },
  chop: { glyph: '🪓', label: 'Chop' },
  repair: { glyph: '🔧', label: 'Repair' },
  collect: { glyph: '🌾', label: 'Collect' },
  meet: { glyph: '👋', label: 'Meet' },
  quest: { glyph: '🚩', label: 'Quest' },
  open: { glyph: '📦', label: 'Look in' },
  full: { glyph: '🎒', label: 'Pack full' },
};
const STRIKE_MS = 360;
/** One step cycle with an empty back. A load slows the feet as well as the pace. */
const STEP_MS = 440;
const HIT_MS: Record<HeroId, number> = { pip: 400, mira: 520, blink: 460, nana: 600 };

type Hiding = { id: string; x: number; y: number; side: number };
type Drop = { id: string; x: number; y: number; kind: 'coin' | 'wood'; n: number };

function canMine(mine: MineDef, chopped: Record<string, boolean>, revealed: string[]) {
  return revealed.includes(mine.id) || mineIsOpen(mine, chopped);
}

/** Everything broken, if there is any wood to mend it with. */
function damagedParts(s: KidsState): RepairTarget[] {
  if (s.carryingWood + s.resources.wood < 1) return [];
  // Trolls leave the towers at the mine alone.
  const { n } = currentLevel(s);
  const parts = ALL_SITES.filter((site) => onMap(site, n)).filter((site): site is Exclude<BuildSite, `outpost-${number}`> => outpostIndex(site) < 0);
  return ['wall' as const, ...parts].filter((t) => repairWood(repairParts(s, t), woodHeals(s.buildingLevels)) > 0);
}

function HpMark({ hp, max }: { hp: number; max: number }) {
  if (max <= 0 || hp >= max) return null;
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  return (
    <View style={styles.bHpTrack}>
      <View
        style={[
          styles.bHpFill,
          { width: `${pct}%`, backgroundColor: pct < 35 ? colors.coral : colors.meadowDeep },
        ]}
      />
    </View>
  );
}

function burstDrops(x: number, y: number, n: number, kind: Drop['kind'], seed: string): Drop[] {
  const count = Math.max(1, Math.round(n));
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const r = 1.15 + (i % 3) * 0.5;
    return {
      id: `${seed}-${i}`,
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.7,
      kind,
      n: 1,
    };
  });
}

const MAX_ZOOM = 1.04;
/** How far down the map the hero stands. Above the middle, so the squares below them stay clear of the joystick. */
const heroAt = (viewH: number) => (viewH > 600 ? 0.47 : 0.44);

/** Near the middle of the camp the view leans to the camp's own middle, so both sides of it stay on screen. */
const LEAN = 9;
function lookAtX(x: number, middle: number) {
  const d = x - middle;
  return Math.abs(d) < LEAN ? middle + (d * Math.abs(d)) / LEAN : x;
}

function worldSize(viewW: number, viewH: number) {
  if (viewW <= 0 || viewH <= 0) return { w: 0, h: 0 };
  // A tall window zooms in a little, but never so far that the buildings at the sides of the camp leave the screen.
  const tile = viewW * Math.max(1, Math.min(MAX_ZOOM, (viewH * 0.9) / viewW)) * TILE_SCALE;
  return { w: tile * MAP, h: tile * MAP };
}

function clampCam(x: number, y: number, viewW: number, viewH: number, worldW: number, worldH: number) {
  const minX = Math.min(0, viewW - worldW);
  const minY = Math.min(0, viewH - worldH);
  return {
    x: Math.max(minX, Math.min(0, x)),
    y: Math.max(minY, Math.min(0, y)),
  };
}

function hitPct(px: number, py: number, x: number, y: number, size: number, worldW: number, worldH: number) {
  const halfX = ((size / 2 + 8) / worldW) * 100;
  const halfY = ((size / 2 + 8) / worldH) * 100;
  return Math.abs(px - x) <= halfX && Math.abs(py - y) <= halfY;
}

function heroLevel(id: HeroId) {
  return levelOf(useKidsStore.getState().heroXp[id]);
}

function heroReach(id: HeroId, level = heroLevel(id)) {
  return (id === 'mira' ? BOW_REACH : REACH) + reachExtra(id, level);
}

function plotPx(worldW: number, pct: number) {
  if (worldW <= 0) return 56;
  return Math.max(48, Math.round((pct / 100) * worldW));
}

/** Every tile that is out of the fog. */
function useTileSet(revealed: string[], townTiles: string[]) {
  return useMemo(() => new Set([...revealed, ...townTiles]), [revealed, townTiles]);
}

export function KeepField() {
  const lastCollectAt = useKidsStore((s) => s.lastCollectAt);
  const recruited = useKidsStore((s) => s.recruited);
  const levelsSeen = useKidsStore((s) => s.levelsSeen);
  const spotStage = useKidsStore((s) => s.spotStage);
  const spotFund = useKidsStore((s) => s.spotFund);
  const buildingLevels = useKidsStore((s) => s.buildingLevels);
  const questsDone = useKidsStore((s) => s.questsDone);
  const heroXp = useKidsStore((s) => s.heroXp);
  const progress = useProgress();
  const collect = useKidsStore((s) => s.collect);
  const pickWood = useKidsStore((s) => s.pickWood);
  const pickCoins = useKidsStore((s) => s.pickCoins);
  const chopTree = useKidsStore((s) => s.chopTree);
  const revealedMines = useKidsStore((s) => s.revealedMines);
  const choppedTrees = useKidsStore((s) => s.choppedTrees);
  const hitWall = useKidsStore((s) => s.hitWall);
  const hitTower = useKidsStore((s) => s.hitTower);
  const hitBuilding = useKidsStore((s) => s.hitBuilding);
  const markHordeWave = useKidsStore((s) => s.markHordeWave);
  const buildingHp = useKidsStore((s) => s.buildingHp);
  const towerHp = useKidsStore((s) => s.towerHp);
  const wallHp = useKidsStore((s) => s.wallHp);
  const hordeWave = useKidsStore((s) => s.hordeWave);
  const hordeLevelN = useKidsStore((s) => s.hordeLevelN);
  const raidCamp = useKidsStore((s) => s.raidCamp);
  const revealCells = useKidsStore((s) => s.revealCells);
  const carryingWood = useKidsStore((s) => s.carryingWood);
  const carryingCoins = useKidsStore((s) => s.carryingCoins);
  const buildingFund = useKidsStore((s) => s.buildingFund);
  const resources = useKidsStore((s) => s.resources);
  const towerLevels = useKidsStore((s) => s.towerLevels);
  const outposts = useKidsStore((s) => s.outposts);
  const fortLevel = useKidsStore((s) => s.fortLevel ?? 0);
  const revealedCells = useKidsStore((s) => s.revealedCells);
  const towerCharge = useKidsStore((s) => s.towerCharge);
  const farmLv = buildingLevels.farm ?? 0;
  const towers = towerLevels.length === 4 ? towerLevels : [0, 0, 0, 0];
  const ringLevel = wallRank({ buildingLevels, towerLevels: towers, fortLevel });
  const buildSnap = {
    buildingLevels,
    towerLevels: towers,
    fortLevel: ringLevel,
    resources,
    carryingWood,
    carryingCoins,
    buildingFund,
    levelsSeen,
    revealedMines,
    outposts,
    towerHp,
  };
  const done = campaignComplete({ levelsSeen });
  const chapter = currentLevel({ levelsSeen });
  const plans = ALL_SITES.filter((site) => onMap(site, chapter.n))
    .map((site) => buildPlan(buildSnap, site))
    // Nothing shows where the gold is before it is found.
    .filter((plan) => outpostIndex(plan.site) < 0 || plan.status !== 'locked');
  // The field is mounted again for each map, so these stay the same while it is up.
  const map = chapter.map;
  const yards = openYards(outposts, ringLevel);
  const town = townOf(chapter.n, yards);
  /** When the runes of each side of the wall last flashed, and the flash on the screen. */
  const runesAt = useRef<Record<number, number>>({});
  const [runes, setRunes] = useState({ side: -1, at: 0 });
  const townRef = useRef(town);
  townRef.current = town;
  const postRanks = town.posts.map((_, i) => outpostRank({ outposts }, i, ringLevel));
  const inTown = (p: { x: number; y: number }) => inRing(town.ring, p);
  const spot = map.spot;
  const woods = forestOf(chapter.n, campMineFound({ revealedMines }), yards);
  const woodsRef = useRef(woods);
  woodsRef.current = woods;
  const spotLines = spotCost({ levelsSeen, spotStage, spotFund, resources, carryingWood, carryingCoins });
  const friendsHere = town.court.filter((pad) => {
    const friend = HEROES.find((h) => h.id === pad.id);
    if (!friend || recruited.includes(pad.id) || heldBlock(friend, questsDone)) return false;
    return mapReached({ levelsSeen }) >= friend.fromMap;
  });

  const [box, setBox] = useState({ width: 0, height: 0 });
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<FieldTarget | null>(null);
  const [floats, setFloats] = useState<{ key: number; food: number; wood: number; coins: number } | null>(null);
  const avatar = useKidsStore((s) => s.avatar);
  const scene = useKidsStore((s) => s.scene);
  const hasSword = useKidsStore((s) => s.hasSword);
  const playScene = useKidsStore((s) => s.playScene);
  const started = useKidsStore((s) => s.started);
  const questOpen = useKidsStore((s) => s.playing);
  const sceneSeenAt = useKidsStore((s) => s.sceneSeenAt);
  const playAs = useKidsStore((s) => s.playAs);
  const [walking, setWalking] = useState(false);
  /** The hero has walked since the field opened. */
  const [walked, setWalked] = useState(false);
  const [face, setFace] = useState(1);
  const [struckAt, setStruckAt] = useState(0);
  /** When Dragonfire was last used, and where its ring of fire goes out from. */
  const [firedAt, setFiredAt] = useState(0);
  const firedRef = useRef(0);
  const [fire, setFire] = useState<{ x: number; y: number; at: number } | null>(null);
  const [chopped, setChopped] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((useKidsStore.getState().choppedTrees ?? []).map((id) => [id, true]))
  );
  const [chopId, setChopId] = useState<string | null>(null);
  const [helpers, setHelpers] = useState<Helper[]>([]);
  const [felled, setFelled] = useState<{ id: string; away: 1 | -1 } | null>(null);
  /** The fallen pine that hides something, and the side its die will land on. The field waits until the player has seen it. */
  const [hiding, setHiding] = useState<Hiding | null>(null);
  const [mineId, setMineId] = useState<string | null>(null);
  const [mineCool, setMineCool] = useState<Record<string, number>>({});
  const [foes, setFoes] = useState<Foe[]>([]);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [shot, setShot] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    key: number;
    arrow?: boolean;
  } | null>(null);
  /** Mira's arrow while somebody else is played. */
  const [helpShot, setHelpShot] = useState<{ x0: number; y0: number; x1: number; y1: number; key: number } | null>(null);
  const [towerShot, setTowerShot] = useState<TowerShot | null>(null);
  /** Until when each tower is frozen, by its `i`. */
  const frozenRef = useRef<Record<number, number>>({});
  const [frozen, setFrozen] = useState<Record<number, number>>({});
  const [loot, setLoot] = useState<{ x: number; y: number; n: number; key: number } | null>(null);
  const [drops, setDrops] = useState<Drop[]>([]);
  const [flies, setFlies] = useState<Fly[]>([]);

  /** How big everything is drawn. The world and the window on it are measured before that, so sizes in px don't need to know. */
  const { scale } = town;
  const view = useMemo(() => ({ width: box.width / scale, height: box.height / scale }), [box.width, box.height, scale]);
  const world = useMemo(() => {
    const full = worldSize(box.width, box.height);
    return { w: full.w / scale, h: full.h / scale };
  }, [box.width, box.height, scale]);
  const inView = { w: world.w * scale, h: world.h * scale };
  /** The size in px of a building that is `pct` % of the world wide. */
  const drawnPx = (pct: number) => plotPx(world.w, pct * scale);
  const boxRef = useRef(view);
  const worldRef = useRef(world);
  boxRef.current = view;
  worldRef.current = world;
  const [camXY, setCamXY] = useState({ x: 0, y: 0 });
  /** Standing in the camp. While its scene is still to come, the ground is whole. */
  const stoneUp = stoneStands(progress) && !sceneDue({ ...progress, started, playing: questOpen, scene, sceneSeenAt });
  const stonePx = (world.w * STONE.w * scale) / 100;
  const camNow = useRef({ x: 0, y: 0 });
  const dragged = useRef(false);
  const partyAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const posRef = useRef({ ...town.home });
  const stickRef = useRef({ x: 0, y: 0 });
  const fieldStickRef = useRef({ x: 0, y: 0 });
  const keysRef = useRef({ x: 0, y: 0 });
  const walkingRef = useRef(false);
  const revealRef = useRef(revealCells);
  revealRef.current = revealCells;
  const foesRef = useRef(foes);
  foesRef.current = foes;
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const choppedRef = useRef(chopped);
  choppedRef.current = chopped;
  useEffect(() => {
    if (!choppedTrees.length) return;
    setChopped((s) => {
      const next = { ...s };
      let changed = false;
      for (const id of choppedTrees) {
        if (!next[id]) {
          next[id] = true;
          changed = true;
        }
      }
      return changed ? next : s;
    });
  }, [choppedTrees]);
  const helpersRef = useRef<Helper[]>([]);
  const [helperAt] = useState<Record<HeroId, Animated.ValueXY>>(() => ({
    pip: new Animated.ValueXY(),
    mira: new Animated.ValueXY(),
    blink: new Animated.ValueXY(),
    nana: new Animated.ValueXY(),
  }));
  /** Who was played a moment ago. They go to work from where the player let them go. */
  const playedRef = useRef<HeroId | null>(null);
  const chopUntil = useRef(0);
  const chopTarget = useRef<string | null>(null);
  const hidingRef = useRef<Hiding | null>(null);
  const mineUntil = useRef(0);
  const mineTarget = useRef<string | null>(null);
  const mineCoolRef = useRef<Record<string, number>>({});
  const dropsRef = useRef<Drop[]>([]);
  const lastHit = useRef(0);
  const lastTower = useRef(0);
  const lastArcher = useRef(-1);
  /** The tower arrow in the air. It lands before the next one leaves. */
  const towerShotRef = useRef<TowerShot | null>(null);
  const lastFlush = useRef(0);
  const lastWave = useRef(0);
  /** The kinds that have come since the field opened. Each is announced the first time. */
  const metRef = useRef(new Set<MonsterKind>());
  const lastFoeSave = useRef(0);
  const savedFoes = useRef(0);
  const lastFeed = useRef(0);
  /** Raids with a troll still about, a moment ago. */
  const raidsRef = useRef<Set<string>>(new Set());
  /** The trolls guarding the map's spot have been seen, so none left means they were shooed. */
  const guarded = useRef(false);
  const ringedRef = useRef<string[]>([]);
  const lastPick = useRef(0);
  const lastDestack = useRef(0);
  const storing = useRef(false);
  const lastPay = useRef(0);
  const movedAt = useRef(0);
  /** The square that just finished. It takes nothing more until the hero steps off, so one stop buys one level. */
  const spentPad = useRef<BuildSite | null>(null);
  const fliesRef = useRef<Fly[]>([]);
  const waveRef = useRef(0);
  const towerLvRef = useRef(towerLevels);
  towerLvRef.current = towerLevels.length === 4 ? towerLevels : [0, 0, 0, 0];
  const raidRef = useRef(raidCamp);
  raidRef.current = raidCamp;
  const pickRef = useRef(pickWood);
  pickRef.current = pickWood;
  const pickCoinsRef = useRef(pickCoins);
  pickCoinsRef.current = pickCoins;
  const chopTreeRef = useRef(chopTree);
  chopTreeRef.current = chopTree;
  const postRanksRef = useRef(postRanks);
  postRanksRef.current = postRanks;
  const minesOpenRef = useRef<string[]>([]);
  minesOpenRef.current = revealedMines;
  const hitWallRef = useRef(hitWall);
  hitWallRef.current = hitWall;
  const hitTowerRef = useRef(hitTower);
  hitTowerRef.current = hitTower;
  const hitBuildingRef = useRef(hitBuilding);
  hitBuildingRef.current = hitBuilding;
  const markWaveRef = useRef(markHordeWave);
  markWaveRef.current = markHordeWave;

  const syncAvatar = (w = worldRef.current, b = boxRef.current) => {
    if (w.w <= 0 || b.width <= 0) return;
    const px = (posRef.current.x / 100) * w.w;
    const py = (posRef.current.y / 100) * w.h;
    partyAnim.setValue({ x: px, y: py });
    const follow = clampCam(b.width / 2 - (lookAtX(posRef.current.x, townRef.current.centre.x) / 100) * w.w, b.height * heroAt(b.height * townRef.current.scale) - py, b.width, b.height, w.w, w.h);
    if (Math.abs(follow.x - camNow.current.x) > 0.5 || Math.abs(follow.y - camNow.current.y) > 0.5) {
      camNow.current = follow;
      setCamXY(follow);
    }
  };

  const throwIn = (pieces: { kind: Fly['kind']; from: { x: number; y: number } }[], to: { x: number; y: number }) => {
    if (!pieces.length) return;
    const t0 = Date.now();
    fliesRef.current = [
      ...fliesRef.current.filter((f) => t0 - f.t0 < FLY_MS),
      ...pieces.map(({ kind, from }, i) => ({ id: `${kind}${t0}-${i}`, kind, x0: from.x, y0: from.y, x1: to.x, y1: to.y, t0 })),
    ];
    setFlies(fliesRef.current);
  };

  /** Throws pieces the player moved, which they can feel. */
  const launch = (pieces: { kind: Fly['kind']; from: { x: number; y: number } }[], to: { x: number; y: number }) => {
    if (!pieces.length) return;
    throwIn(pieces, to);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  };

  /** Pays into the square the hero stands on, and sends the pieces flying from their back or from the hall. */
  const payInto = (site: BuildSite, pad: Pad, all: boolean) => {
    const paid = useKidsStore.getState().payInto(site, all);
    if (!paid.ok) return;
    if (paid.back.coins || paid.hall.coins) sound('coins');
    if (paid.built) {
      sound('build');
      spentPad.current = site;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    const p = posRef.current;
    const back = { x: p.x, y: p.y - 1.4 };
    launch(
      [
        ...(paid.back.wood ? [{ kind: 'wood' as const, from: back }] : []),
        ...(paid.back.coins ? [{ kind: 'coin' as const, from: back }] : []),
        ...(paid.hall.wood ? [{ kind: 'wood' as const, from: townRef.current.plots.store }] : []),
        ...(paid.hall.coins ? [{ kind: 'coin' as const, from: townRef.current.plots.store }] : []),
      ],
      pad
    );
  };

  const paySpot = (all: boolean) => {
    if (!spot?.pad) return;
    const paid = useKidsStore.getState().paySpot(all);
    if (!paid.ok) return;
    if (paid.back.coins || paid.hall.coins) sound('coins');
    if (paid.built) sound('build');
    if (paid.built) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    // The hall is far away out here, so everything comes off the hero's back.
    const from = { x: posRef.current.x, y: posRef.current.y - 1.4 };
    launch(
      [
        ...(paid.back.wood || paid.hall.wood ? [{ kind: 'wood' as const, from }] : []),
        ...(paid.back.coins || paid.hall.coins ? [{ kind: 'coin' as const, from }] : []),
      ],
      spot.pad
    );
  };

  const revealed = revealedCells.length ? revealedCells : startRevealed();
  const revealedSet = useTileSet(revealed, town.tiles);

  useEffect(() => {
    const stale = revealedCells.some((k) => {
      const [c, r] = k.split(',').map(Number);
      return c > MAP - 1 || r > MAP - 1;
    });
    if (stale || !revealedCells.includes(cellKey(1, 1))) {
      useKidsStore.setState({ revealedCells: startRevealed() });
    }
    const lv = useKidsStore.getState().towerLevels;
    const built = (lv ?? []).filter((n) => n > 0).length;
    const look = useKidsStore.getState().buildingLevels.lookout ?? 0;
    if (look > 0 && built === 0) {
      const next = [0, 0, 0, 0];
      for (let i = 0; i < Math.min(4, look); i++) next[i] = 1;
      const all = next.every((n) => n === 1);
      useKidsStore.setState({ towerLevels: next, fortLevel: all ? Math.max(1, useKidsStore.getState().fortLevel) : 0 });
    } else if (built >= 4 && (useKidsStore.getState().fortLevel ?? 0) < 1) {
      useKidsStore.setState({ fortLevel: 1 });
    }
  }, [revealCells, revealedCells]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 80);
    return () => clearInterval(id);
  }, []);

  // Won the map: what still lies on the grass comes along too.
  const mapN = chapter.n;
  useEffect(
    () => () => {
      const game = useKidsStore.getState();
      if (game.levelsSeen !== mapN) return;
      const left = { wood: 0, coins: 0 };
      for (const drop of dropsRef.current) left[drop.kind === 'wood' ? 'wood' : 'coins'] += drop.n;
      dropsRef.current = [];
      if (left.wood || left.coins) game.storeLoot(left);
    },
    [mapN]
  );

  useEffect(() => {
    if (!floats) return;
    const t = setTimeout(() => setFloats(null), 1000);
    return () => clearTimeout(t);
  }, [floats]);

  useEffect(() => {
    if (!loot) return;
    const t = setTimeout(() => setLoot(null), 900);
    return () => clearTimeout(t);
  }, [loot]);

  useEffect(() => {
    if (!felled) return;
    const t = setTimeout(() => setFelled(null), FALL_MS);
    return () => clearTimeout(t);
  }, [felled]);

  useEffect(() => {
    if (!shot) return;
    const t = setTimeout(() => setShot(null), 320);
    return () => clearTimeout(t);
  }, [shot]);

  useEffect(() => {
    syncAvatar(world, view);
  }, [view, world]);

  useEffect(() => {
    if (hordeLevelN === chapter.n) waveRef.current = hordeWave;
  }, [hordeLevelN, hordeWave, chapter.n]);

  // The stone scene is watched with the hero beside the stone and looking at it.
  useEffect(() => {
    if (scene !== 'stone') return;
    posRef.current = { ...townRef.current.stand };
    stickRef.current = { x: 0, y: 0 };
    setSelected(null);
    setFace(-1);
    setWalking(false);
    syncAvatar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useEffect(() => {
    const restore = () => {
      const saved = useKidsStore.getState();
      if (!saved.foes.length) return;
      foesRef.current = saved.foes;
      savedFoes.current = saved.foes.length;
      setFoes(saved.foes);
    };
    if (useKidsStore.persist.hasHydrated()) restore();
    return useKidsStore.persist.onFinishHydration(restore);
  }, []);

  useEffect(() => {
    const blocks = blocksOf(chapter.n);
    let raf = 0;
    let last = Date.now();
    const tick = () => {
      const town = townRef.current;
      const woods = woodsRef.current;
      // Ask for the next frame first, so one bad frame can't stop the hero for good.
      raf = requestAnimationFrame(tick);
      const nowTick = Date.now();
      const dt = Math.min(0.05, (nowTick - last) / 1000);
      last = nowTick;
      // Hold everything still behind a story card.
      if (storyWaits(useKidsStore.getState())) return;
      // And while a fallen tree shows what it hides.
      if (hidingRef.current) return;
      const who = avatarRef.current;
      const level = heroLevel(who);
      const reachNow = heroReach(who, level);
      const chopping = nowTick < chopUntil.current;
      const mining = nowTick < mineUntil.current;
      // A finished swing stays busy until it pays out below, or holding a direction would restart it forever.
      const busy = chopping || mining || chopTarget.current !== null || mineTarget.current !== null;
      const bagNow = useKidsStore.getState();
      const packCap = packMax(bagNow);
      const load = carryLoad(bagNow, packCap);
      const room = carryRoom(bagNow, packCap);

      let mx = stickRef.current.x + fieldStickRef.current.x + keysRef.current.x;
      let my = stickRef.current.y + fieldStickRef.current.y + keysRef.current.y;
      const mag = Math.hypot(mx, my);
      const speed = walkSpeed(mag, load, pace(bagNow.buildingLevels));
      const w = worldRef.current;

      if (busy || mag > 0.15) movedAt.current = nowTick;
      if (!busy && mag > 0.15 && w.w > 0) {
        mx /= mag;
        my /= mag;
        if (mx > 0.2) setFace(1);
        else if (mx < -0.2) setFace(-1);
        const next = stepRound(blocks, posRef.current, {
          x: Math.max(4, Math.min(96, posRef.current.x + mx * speed * dt)),
          y: Math.max(4, Math.min(96, posRef.current.y + my * speed * dt)),
        });
        const readyMine =
          room.coins > 0
            ? woods.mines.find(
                (m) =>
                  canMine(m, choppedRef.current, minesOpenRef.current) &&
                  distPct(next.x, next.y, m.x, m.y) <= MINE_REACH &&
                  nowTick >= (mineCoolRef.current[m.id] ?? 0)
              )
            : undefined;
        const tree =
          room.wood > 0
            ? treeOnWalk(next.x, next.y, mx, my, choppedRef.current, woods)
            : goalTree(next.x, next.y, CHOP_REACH, choppedRef.current, ringedRef.current, woods);
        if (readyMine) {
          mineUntil.current = nowTick + MINE_MS;
          mineTarget.current = readyMine.id;
          setMineId(readyMine.id);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        } else if (tree) {
          chopUntil.current = nowTick + chopMs(tree);
          chopTarget.current = tree.id;
          setChopId(tree.id);
          setFace(tree.x >= posRef.current.x ? 1 : -1);
          sound('chop');
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        } else {
          posRef.current = next;
        }
        const cell = tileOf(posRef.current.x, posRef.current.y);
        revealRef.current([cellKey(cell.c, cell.r)]);
        if (!walkingRef.current) {
          walkingRef.current = true;
          setWalking(true);
          setWalked(true);
          // Rolled down, the goals lie over the hero and the arrow.
          if (!useKidsStore.getState().goalsRolledUp) useKidsStore.getState().rollGoals(true);
        }
      } else if (walkingRef.current && !busy) {
        walkingRef.current = false;
        setWalking(false);
      }

      if (chopTarget.current && nowTick >= chopUntil.current) {
        const id = chopTarget.current;
        const tree = pineById(id, woods);
        chopTarget.current = null;
        setChopId(null);
        if (tree && !choppedRef.current[id]) {
          choppedRef.current = { ...choppedRef.current, [id]: true };
          setChopped((s) => ({ ...s, [id]: true }));
          const firstRoll = bagNow.levelsSeen === 0 && !bagNow.choppedTrees.some((t) => pineById(t, woods)?.main);
          chopTreeRef.current(id);
          const raid = foesRef.current.some((f) => f.hp > 0 && !f.still);
          if (pineRolls(tree, woods) && pineSurprises(firstRoll, raid)) {
            hidingRef.current = { id, x: tree.x, y: tree.y, side: chopRoll(firstRoll) };
            setHiding(hidingRef.current);
          }
          if (tree.main) useKidsStore.getState().earnXp(XP.bigPine, who);
          sound('fall');
          setFelled({ id, away: tree.x >= posRef.current.x ? 1 : -1 });
          minesOpenRef.current = useKidsStore.getState().revealedMines;
          dropsRef.current = dropsRef.current.concat(burstDrops(tree.x, tree.y, tree.wood, 'wood', `${id}-w`));
        }
      }

      if (mineTarget.current && nowTick >= mineUntil.current) {
        const id = mineTarget.current;
        const mine = woods.mines.find((m) => m.id === id);
        mineTarget.current = null;
        setMineId(null);
        if (mine) {
          mineCoolRef.current = { ...mineCoolRef.current, [id]: nowTick + MINE_COOL_MS };
          setMineCool(mineCoolRef.current);
          const coins = digCoins(mine, useKidsStore.getState().outposts);
          dropsRef.current = dropsRef.current.concat(burstDrops(mine.x, mine.y, coins, 'coin', `${id}-m${nowTick}`));
          setLoot({ x: mine.x, y: mine.y, n: coins, key: nowTick });
        }
      }

      const standMine =
        !busy &&
        !mineTarget.current &&
        room.coins > 0 &&
        woods.mines.find(
          (m) =>
            canMine(m, choppedRef.current, minesOpenRef.current) &&
            distPct(posRef.current.x, posRef.current.y, m.x, m.y) <= MINE_REACH &&
            nowTick >= (mineCoolRef.current[m.id] ?? 0)
        );
      if (standMine) {
        mineUntil.current = nowTick + MINE_MS;
        mineTarget.current = standMine.id;
        setMineId(standMine.id);
      }

      const p = posRef.current;

      const snap = useKidsStore.getState();
      const hordeCap = chapter.hordes;
      if (snap.hordeLevelN !== chapter.n) {
        waveRef.current = 0;
        markWaveRef.current(0, chapter.n);
        lastWave.current = mag > 0.15 ? nowTick + 6000 : 0;
      }
      // Armed by walking, so trolls don't keep raiding while nobody is playing.
      if (mag > 0.15 && lastWave.current === 0) {
        const wait = nextRaidDelay(waveRef.current, hordeCap, foesRef.current.filter((f) => f.hp > 0 && !f.still).length, chapter.n);
        if (wait !== null) lastWave.current = nowTick + wait;
      }
      if (lastWave.current && nowTick >= lastWave.current) {
        waveRef.current += 1;
        lastWave.current = 0;
        sound('horn');
        const party = raidParty(chapter.n, waveRef.current, hordeCap, Boolean(chapter.boss));
        const spawned = party.map((kind, i) => makeFoe(kind, chapter.n, `w${chapter.n}-${waveRef.current}-${i}`, spawnEdge(waveRef.current + i)));
        const fresh = party.filter((kind) => !metRef.current.has(kind));
        party.forEach((kind) => metRef.current.add(kind));
        const news = newsOf(fresh, chapter.n);
        if (news) useKidsStore.getState().say(news);
        if (chapter.boss && waveRef.current === hordeCap) {
          const edge = spawnEdge(waveRef.current);
          spawned.push({
            id: `w${chapter.n}-${waveRef.current}-${chapter.boss}`,
            x: edge.x,
            y: edge.y + 3,
            coins: 20,
            hp: BOSS_HP,
            max: BOSS_HP,
            nextBash: 0,
            boss: chapter.boss,
          });
          useKidsStore.getState().say('Boom, boom! Thump the drum troll is coming!');
        }
        foesRef.current = [...foesRef.current.filter((f) => f.hp > 0), ...spawned];
        markWaveRef.current(waveRef.current, chapter.n);
      }

      const wallsNow = snap.wallHp;
      const towersHpNow = snap.towerHp.length === 4 ? snap.towerHp : [0, 0, 0, 0];
      const fortNow = snap.fortLevel ?? 0;
      let trollsMoved = false;
      const bashers: { id: string; side: number }[] = [];
      const pricked: Foe[] = [];
      foesRef.current = foesRef.current.map((f) => {
        if (f.hp <= 0 || f.still || nowTick < (f.dazedUntil ?? 0) || nowTick < (f.setsOff ?? 0) || nowTick < (f.castsUntil ?? 0)) return f;
        if (f.digsUntil) {
          if (digging(f, nowTick)) return f;
          trollsMoved = true;
          return comeUp(f, town.ring, nowTick);
        }
        const flying = isFlying(f);
        const dCamp = distPct(f.x, f.y, town.centre.x, town.centre.y);
        const { pace: quick, bulk, bash } = monsterOf(f);
        const step = HORDE_SPEED * quick * dt;
        const d = Math.max(0.2, dCamp);
        const ahead = { x: f.x + ((town.centre.x - f.x) / d) * step, y: f.y + ((town.centre.y - f.y) / d) * step };
        const { x: nx, y: ny } = flying ? ahead : stepRound(blocks, f, ahead);

        let hit = null as ReturnType<typeof clampToWalls>['hit'];
        for (const slot of flying ? [] : town.slots) {
          if ((towersHpNow[slot.i] ?? 0) > 0 && distPct(nx, ny, slot.x, slot.y) < TOWER_GAP + bulk) {
            const round = roundTower(f, slot, step);
            if (round) {
              trollsMoved = true;
              return { ...f, ...round };
            }
            hit = { kind: 'tower', i: slot.i };
            break;
          }
        }
        const blocked = hit ? { x: f.x, y: f.y, hit } : clampToWalls(f.x, f.y, nx, ny, wallsNow, flying ? 0 : fortNow, town.ring, town.yards);
        if (blocked.hit) {
          const digs = blocked.hit.kind === 'wall' ? startDig({ ...f, x: blocked.x, y: blocked.y }, blocked.hit.i, nowTick) : null;
          if (digs) {
            trollsMoved = true;
            return digs;
          }
          trollsMoved = true;
          let hp = f.hp;
          if (blocked.hit.kind === 'wall') bashers.push({ id: f.id, side: blocked.hit.i });
          if (nowTick >= (f.nextBash ?? 0)) {
            if (blocked.hit.kind === 'wall') {
              hitWallRef.current(blocked.hit.i, wallBash(fortNow, f.kind, bash));
              hp = hurt(f, thornPrick(fortNow)).hp;
              if (hp <= 0) pricked.push(f);
            } else if (blocked.hit.kind === 'tower') hitTowerRef.current(blocked.hit.i, bash);
          }
          return { ...f, hp, x: blocked.x, y: blocked.y, nextBash: nowTick >= (f.nextBash ?? 0) ? nowTick + BASH_MS : f.nextBash };
        }

        const spots = CAMP_SITES.filter((site) => onMap(site, chapter.n)).map((site) => ({ id: site as BuildingId, ...(town.plots[site as PlotId] ?? town.plots.castle) }));
        let near: { id: BuildingId; x: number; y: number; dist: number } | null = null;
        for (const s of spots) {
          const lv = s.id === 'castle' ? snap.buildingLevels.castle ?? 1 : snap.buildingLevels[s.id] ?? 0;
          const max = maxBuildingHp(s.id, lv);
          if (max <= 0) continue;
          const hp = snap.buildingHp[s.id] ?? max;
          if (hp <= 0) continue;
          const dd = distPct(blocked.x, blocked.y, s.x, s.y);
          if (dd <= BASH_REACH && (!near || dd < near.dist)) near = { ...s, dist: dd };
        }
        if (near) {
          trollsMoved = true;
          if (nowTick >= (f.nextBash ?? 0)) hitBuildingRef.current(near.id, bash);
          return { ...f, nextBash: nowTick >= (f.nextBash ?? 0) ? nowTick + BASH_MS : f.nextBash };
        }

        if (dCamp < 6) {
          const keepHp = snap.buildingHp.castle ?? maxBuildingHp('castle', snap.buildingLevels.castle ?? 1);
          trollsMoved = true;
          if (keepHp <= 0) {
            // It takes some wood once, then stays put until the player shoos it.
            if (!f.raided) raidRef.current(f.kind);
            return f.raided ? f : { ...f, raided: true };
          }
          if (nowTick >= (f.nextBash ?? 0)) hitBuildingRef.current('castle', bash);
          return { ...f, nextBash: nowTick >= (f.nextBash ?? 0) ? nowTick + BASH_MS : f.nextBash };
        }

        trollsMoved = true;
        return { ...f, x: blocked.x, y: blocked.y };
      });
      foesRef.current = lookFor(spreadOut(foesRef.current, HORDE_SPEED * dt, town.ring, town.yards), p);

      const standingTowers = [...town.slots.filter((slot) => (towerLvRef.current[slot.i] ?? 0) > 0 && (towersHpNow[slot.i] ?? 0) > 0), ...town.posts.filter((slot, k) => postRanksRef.current[k] > 0)];
      const frost = castFrost(foesRef.current, standingTowers, frozenRef.current, nowTick);
      if (frost.froze.length) {
        foesRef.current = frost.foes;
        frozenRef.current = { ...frozenRef.current, ...Object.fromEntries(frost.froze.map((i) => [i, nowTick + FREEZE_MS])) };
        setFrozen(frozenRef.current);
      }

      // Shooed by a tower or the thorns of the wall: the coins drop, and the party learns half as much as from its own work.
      const ranOff = (f: Foe) => {
        dropsRef.current = dropsRef.current.concat(burstDrops(f.x, f.y, f.coins, 'coin', f.id));
        useKidsStore.getState().earnXp(Math.ceil((f.boss ? XP.boss : monsterOf(f).xp) / 2));
      };
      pricked.forEach(ranOff);

      for (const side of new Set(bashers.map((b) => b.side))) {
        if (!runesFlash(fortNow, runesAt.current[side], nowTick)) continue;
        runesAt.current[side] = nowTick;
        const there = new Set(bashers.filter((b) => b.side === side).map((b) => b.id));
        foesRef.current = foesRef.current.map((f) => (there.has(f.id) ? { ...f, dazedUntil: nowTick + RUNE_DAZE_MS } : f));
        setRunes({ side, at: nowTick });
      }

      const arrow = towerShotRef.current;
      if (arrow && nowTick >= arrow.lands) {
        towerShotRef.current = null;
        const { foes: after, shooed: ran } = landArrow(foesRef.current, arrow, chapter.n);
        foesRef.current = after;
        // Or a render before the next flush would bring back the trolls from before the hit.
        trollsMoved = true;
        if (ran) {
          ranOff(ran);
        }
      }
      if (nowTick - lastTower.current > TOWER_SHOT_MS) {
        lastTower.current = nowTick;
        // Trolls that stay at a place in the woods are the player's to shoo, not the archers'.
        const raiders = foesRef.current.filter((f) => !f.still && !hidden(f));
        const thawed = (i: number, hp: number) => ((frozenRef.current[i] ?? 0) > nowTick ? 0 : hp);
        const next = nextTowerShot([...town.slots, ...town.posts], lastArcher.current, [...towerLvRef.current, ...postRanksRef.current], [...towersHpNow, 1, 1].map((hp, i) => thawed(i, hp)), raiders, nowTick, towerExtra(snap.buildingLevels));
        if (next) {
          lastArcher.current = next.tower;
          towerShotRef.current = next;
          setTowerShot(next);
        }
      }

      const crew = helpersFor(helpersRef.current, snap.recruited, who, town, playedRef.current ? { id: playedRef.current, ...p } : undefined);
      // Not before the save is in, or Pip would seem to have been played first.
      if (snap.started) playedRef.current = who;
      if (snap.started && crew.length) {
        const work = stepHelpers(
          crew,
          {
            town,
            wall: fortNow,
            foes: foesRef.current.filter((f) => !hidden(f)),
            hurt: hurtParts(useKidsStore.getState(), town),
            woods,
            chopped: choppedRef.current,
            taken: chopTarget.current,
            seen: new Set([...snap.revealedCells, ...town.tiles]),
            levelOf: heroLevel,
          },
          nowTick,
          dt
        );
        const was = helpersRef.current;
        helpersRef.current = work.helpers;
        for (const h of work.helpers) helperAt[h.id].setValue({ x: (h.x / 100) * w.w, y: (h.y / 100) * w.h });
        // Where they are is moved above. Only something new to draw goes through a render.
        const same = (a: Helper, b?: Helper) => b && a.id === b.id && a.doing === b.doing && a.face === b.face && a.wood === b.wood && a.struckAt === b.struckAt;
        if (was.length !== work.helpers.length || !work.helpers.every((h, i) => same(h, was[i]))) setHelpers(work.helpers);
        for (const deed of work.deeds) {
          if (deed.kind === 'hit') {
            const ran: Foe[] = [];
            foesRef.current = foesRef.current.map((f) => {
              if (!deed.foes.includes(f.id) || f.hp <= 0) return f;
              const next = hurt(f, deed.power);
              if (next.hp <= 0) ran.push(next);
              return next;
            });
            trollsMoved = true;
            ran.forEach(ranOff);
            const aim = foesRef.current.find((f) => f.id === deed.foes[0]);
            if (deed.by === 'mira' && aim) setHelpShot({ x0: deed.from.x, y0: deed.from.y, x1: aim.x, y1: aim.y, key: nowTick });
          } else if (deed.kind === 'chop') {
            choppedRef.current = { ...choppedRef.current, [deed.tree]: true };
            setChopped((s) => ({ ...s, [deed.tree]: true }));
            chopTreeRef.current(deed.tree);
          } else if (deed.kind === 'store') {
            useKidsStore.getState().storeWood(deed.wood);
            throwIn(Array.from({ length: deed.wood }, () => ({ kind: 'wood' as const, from: deed.from })), town.plots.store);
          } else useKidsStore.getState().mendPart(deed.part, deed.hp);
        }
      } else if (helpersRef.current.length) {
        helpersRef.current = [];
        setHelpers([]);
      }

      let nearest: Foe | null = null;
      let nearestD = 999;
      for (const f of foesRef.current) {
        if (f.hp <= 0 || hidden(f)) continue;
        const d = edgeDist(p, f);
        if (d < nearestD) {
          nearestD = d;
          nearest = f;
        }
      }
      const inRange = nearest !== null && nearestD <= reachNow ? nearest : null;
      if (inRange && nowTick - lastHit.current >= hitMs(HIT_MS[who], level)) {
        lastHit.current = nowTick;
        const hits = hitList(foesRef.current, inRange, p, reachNow, sweepExtra(who, level));
        const daze = dazeMs(who, level);
        let shooed = 0;
        foesRef.current = foesRef.current.map((f) => {
          if (!hits.includes(f.id) || f.hp <= 0) return f;
          const next = hurt(f, hitPower(level));
          if (next.hp <= 0) {
            shooed += 1;
            useKidsStore.getState().earnXp(f.boss ? XP.boss : monsterOf(f).xp, who);
            dropsRef.current = dropsRef.current.concat(burstDrops(f.x, f.y, f.coins, 'coin', f.id));
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
          }
          return daze ? { ...next, dazedUntil: nowTick + daze } : next;
        });
        const mend = mendHp(who, level) * shooed;
        if (mend) useKidsStore.getState().mendCamp(mend);
        setStruckAt(nowTick);
        if (mag <= 0.15) setFace(inRange.x >= p.x ? 1 : -1);
        // The knight's sword does its own reaching; the others send something across.
        if (who !== 'pip') setShot({ x0: p.x, y0: p.y, x1: inRange.x, y1: inRange.y, key: nowTick, arrow: who === 'mira' });
      }

      const whole = foesRef.current;
      foesRef.current = splitUp(whole, chapter.n);
      if (foesRef.current !== whole) trollsMoved = true;

      const tid = inRange && inRange.hp > 0 ? inRange.id : nearest !== null && nearest.hp > 0 ? nearest.id : null;
      setTargetId((cur) => (cur === tid ? cur : tid));

      const raids = raidsOut(foesRef.current);
      const shooed = [...raidsRef.current].filter((id) => !raids.has(id)).length;
      raidsRef.current = raids;
      if (shooed) useKidsStore.getState().countRaids(shooed);

      if (spot && snap.started && useKidsStore.persist.hasHydrated()) {
        if (snap.spotStage === 0) {
          if (spot.guards) {
            const left = foesRef.current.some((f) => f.still && f.hp > 0);
            if (left) guarded.current = true;
            else if (guarded.current) useKidsStore.getState().advanceSpot();
            else foesRef.current = [...foesRef.current, ...guardsOf(spot, chapter.n)];
          } else if (spot.cover) {
            if (woods.cover.every((id) => choppedRef.current[id])) useKidsStore.getState().advanceSpot();
          } else if (distPct(p.x, p.y, spot.x, spot.y) <= FIND_REACH) {
            useKidsStore.getState().advanceSpot();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          }
        } else if (snap.spotStage === 1 && !spot.cost && inTown(p)) {
          useKidsStore.getState().advanceSpot();
        }
      }

      const living = foesRef.current.filter((f) => f.hp > 0);
      const foeSaveDue = living.length > 0 && nowTick - lastFoeSave.current > FOE_SAVE_MS;
      if (useKidsStore.persist.hasHydrated() && snap.started && (foeSaveDue || living.length !== savedFoes.current)) {
        lastFoeSave.current = nowTick;
        savedFoes.current = living.length;
        useKidsStore.getState().saveFoes(living);
      }

      let dropsMoved = false;
      if (dropsRef.current.length) {
        const bagPick = useKidsStore.getState();
        const left = carryRoom(bagPick, packMax(bagPick));
        const fits = (drop: Drop) => (drop.kind === 'wood' ? left.wood : left.coins) > 0;
        const canPick = nowTick - lastPick.current >= STACK_MS;
        let picked: Drop | null = null;
        let pickedD = 999;
        const kept: Drop[] = [];
        for (const drop of dropsRef.current) {
          const d = distPct(p.x, p.y, drop.x, drop.y);
          if (canPick && fits(drop) && d <= PICK_REACH && d < pickedD) {
            if (picked) kept.push(picked);
            picked = drop;
            pickedD = d;
            continue;
          }
          if (fits(drop) && d <= MAGNET_REACH) {
            const pull = Math.min(1, 12 * dt);
            kept.push({
              ...drop,
              x: drop.x + (p.x - drop.x) * pull,
              y: drop.y + (p.y - drop.y) * pull,
            });
            dropsMoved = true;
            continue;
          }
          kept.push(drop);
        }
        if (picked) {
          lastPick.current = nowTick;
          dropsMoved = true;
          const take = Math.min(picked.n, 1);
          if (picked.kind === 'wood') pickRef.current(take, true);
          else {
            pickCoinsRef.current(take, true);
            sound('coin');
          }
          if (picked.n > take) kept.push({ ...picked, n: picked.n - take });
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }
        if (dropsMoved) dropsRef.current = kept;
      }

      const standing = nowTick - movedAt.current >= STAND_MS;
      if (snap.started && nowTick - lastPay.current >= PAY_MS) {
        lastPay.current = nowTick;
        const live = useKidsStore.getState();
        const under = planUnder(p, ALL_SITES.filter((site) => onMap(site, chapter.n)).map((site) => buildPlan(live, site)), town);
        if (under?.site !== spentPad.current) spentPad.current = null;
        if (standing && under && under.site !== spentPad.current && canPay(under)) {
          payInto(under.site, padFor(under.site, under.level, town), false);
        }
        if (standing && onSpotPad(p, spot) && canPaySpot(spotCost(live))) paySpot(false);
      }
      if (standing && onPad(p, hallPad(town))) storing.current = true;
      if (storing.current && nowTick - lastDestack.current >= DESTACK_MS) {
        lastDestack.current = nowTick;
        const piece = nearHall(p, town) ? useKidsStore.getState().storePiece() : { wood: 0, coins: 0 };
        if (!piece.wood && !piece.coins) storing.current = false;
        if (piece.coins) sound('coins');
        launch(
          [
            ...(piece.wood ? [{ kind: 'wood' as const, from: { x: p.x, y: p.y - 0.6 } }] : []),
            ...(piece.coins ? [{ kind: 'coin' as const, from: { x: p.x, y: p.y - 2 } }] : []),
          ],
          town.plots.store
        );
      }

      if (fliesRef.current.length && nowTick - lastFeed.current > 80) {
        lastFeed.current = nowTick;
        const live = fliesRef.current.filter((f) => nowTick - f.t0 < FLY_MS);
        if (live.length !== fliesRef.current.length) {
          fliesRef.current = live;
          setFlies(live);
        }
      }

      if (trollsMoved || inRange || chopping || mining || dropsMoved || nowTick - lastFlush.current > 80) {
        lastFlush.current = nowTick;
        setFoes(foesRef.current);
        setDrops(dropsRef.current);
      }

      syncAvatar();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [partyAnim]);

  useEffect(() => {
    const onDown = (e: { key: string; preventDefault: () => void }) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') keysRef.current.y = -1;
      if (k === 'arrowdown' || k === 's') keysRef.current.y = 1;
      if (k === 'arrowleft' || k === 'a') keysRef.current.x = -1;
      if (k === 'arrowright' || k === 'd') keysRef.current.x = 1;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault?.();
    };
    const onUp = (e: { key: string }) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') keysRef.current.y = 0;
      if (k === 'arrowdown' || k === 's') keysRef.current.y = 0;
      if (k === 'arrowleft' || k === 'a') keysRef.current.x = 0;
      if (k === 'arrowright' || k === 'd') keysRef.current.x = 0;
    };
    const g = globalThis as typeof globalThis & {
      addEventListener?: (t: string, fn: (e: { key: string; preventDefault: () => void }) => void) => void;
      removeEventListener?: (t: string, fn: (e: { key: string }) => void) => void;
    };
    g.addEventListener?.('keydown', onDown);
    g.addEventListener?.('keyup', onUp);
    return () => {
      g.removeEventListener?.('keydown', onDown);
      g.removeEventListener?.('keyup', onUp);
    };
  }, []);

  const collectReady = lastCollectAt === 0 || now - lastCollectAt >= COLLECT_WAIT_MS;
  const reach = heroReach(avatar);
  const alive = foes.filter((f) => f.hp > 0);
  const reachPx = world.w > 0 ? (reach / 100) * world.w : 90;
  const hallSize = drawnPx(town.plots.store.w);
  const spotPx = spot ? plotPx(world.w, spot.w) : 0;
  const spotDone = spotStage >= (spot?.cost ? 2 : 1);
  const carryTotal = carryingWood + carryingCoins;
  /** What the hero being played can carry of each. */
  const packCap = packMax({ avatar, heroXp, hasSword });

  const onSparkleCollect = () => {
    if (!farmLv) return;
    const state = useKidsStore.getState();
    const ready = state.lastCollectAt === 0 || Date.now() - state.lastCollectAt >= COLLECT_WAIT_MS;
    if (!ready) return;
    const amounts = collectYield(state.buildingLevels);
    const result = collect();
    if (!result.ok) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setFloats({ key: Date.now(), ...amounts });
  };

  useCardVoice();

  /** The die has been seen: what was hiding comes out by the stump, and the field goes on. */
  const letOut = () => {
    const h = hidingRef.current;
    if (!h) return;
    const find = WOOD_DIE[h.side];
    if (FIND_COINS[find]) dropsRef.current = dropsRef.current.concat(burstDrops(h.x, h.y, FIND_COINS[find], 'coin', `${h.id}-t`));
    if (find === 'creature') {
      const foe = makeFoe(creatureOf(chapter.n), chapter.n, `wild-${h.id}`, jumpsOutAt(h, posRef.current));
      foesRef.current = [...foesRef.current, { ...foe, wild: true, setsOff: Date.now() + CREATURE_WAITS_MS }];
      // Closing the card renders before the next flush, which would take the creature away again.
      setFoes(foesRef.current);
    }
    hidingRef.current = null;
    setHiding(null);
  };

  const startChop = (tree: ForestPine) => {
    chopUntil.current = Date.now() + chopMs(tree);
    chopTarget.current = tree.id;
    setChopId(tree.id);
    setFace(tree.x >= posRef.current.x ? 1 : -1);
    sound('chop');
  };

  /** What the big button does from here. It is asked again on the press, so the label and the deed always agree. */
  const actionNow = (): Action => {
    const p = posRef.current;
    const t = Date.now();
    const s = useKidsStore.getState();
    const carrying = s.carryingWood + s.carryingCoins;
    return nextAction({
      hero: p,
      trollInReach: foesRef.current.some((f) => f.hp > 0 && edgeDist(p, f) <= heroReach(avatarRef.current)),
      town,
      under: planUnder(p, ALL_SITES.map((site) => buildPlan(s, site)), town),
      onSpot: onSpotPad(p, spot) && canPaySpot(spotCost(s)),
      carrying,
      fullWood: !carryRoom(s, packMax(s)).wood,
      fullCoins: !carryRoom(s, packMax(s)).coins,
      mineId: woods.mines.find(
        (m) =>
          canMine(m, choppedRef.current, minesOpenRef.current) &&
          distPct(p.x, p.y, m.x, m.y) <= MINE_REACH + 2 &&
          t >= (mineCoolRef.current[m.id] ?? 0)
      )?.id,
      treeId: nearestTree(p.x, p.y, CHOP_REACH + 2, choppedRef.current, woods)?.id,
      goalTreeId: goalTree(p.x, p.y, CHOP_REACH + 2, choppedRef.current, ringedRef.current, woods)?.id,
      damaged: damagedParts(s),
      farmReady:
        (s.buildingLevels.farm ?? 0) > 0 && (s.lastCollectAt === 0 || t - s.lastCollectAt >= COLLECT_WAIT_MS),
      waiting: friendsHere.map((pad) => pad.id),
    });
  };

  /** The sword's great swing: everything near the hero is hit at once, and what it beats drops double. */
  const doFire = () => {
    if (hidingRef.current) return;
    const t = Date.now();
    const { say, earnXp, mendCamp } = useKidsStore.getState();
    if (fireCharge(t, firedRef.current) < 1) {
      say(`${DRAGONFIRE.name} is coming back. Wait for the button to fill up.`);
      return;
    }
    const who = avatarRef.current;
    const level = heroLevel(who);
    const p = posRef.current;
    const burnt = dragonfire(foesRef.current, p, level);
    if (!burnt.hit) {
      say(`No enemies near. Save ${DRAGONFIRE.name} for when they come close.`);
      return;
    }
    foesRef.current = burnt.foes;
    for (const f of burnt.beaten) {
      earnXp(f.boss ? XP.boss : monsterOf(f).xp, who);
      dropsRef.current = dropsRef.current.concat(burstDrops(f.x, f.y, f.coins * DRAGONFIRE.gold, 'coin', `${f.id}-df`));
    }
    const mend = mendHp(who, level) * burnt.beaten.length;
    if (mend) mendCamp(mend);
    firedRef.current = t;
    setFiredAt(t);
    setFire({ x: p.x, y: p.y, at: t });
    // The great swing is seen to its end before the next usual hit.
    lastHit.current = t;
    setStruckAt(t);
    setFoes(foesRef.current);
    sound('stoneRing');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    if (burnt.beaten.length) say(`${DRAGONFIRE.name}! ${burnt.beaten.length === 1 ? 'One enemy' : `${burnt.beaten.length} enemies`} shooed, and double gold.`);
  };

  const doAction = () => {
    if (hidingRef.current || chopTarget.current || mineTarget.current) return;
    const act = actionNow();
    const { say, repair } = useKidsStore.getState();
    if (act.kind === 'fight') lastHit.current -= hitMs(HIT_MS[avatarRef.current], heroLevel(avatarRef.current)) / 2;
    else if (act.kind === 'build') payInto(act.plan.site, padFor(act.plan.site, act.plan.level, town), true);
    else if (act.kind === 'spot') paySpot(true);
    else if (act.kind === 'store') storing.current = true;
    else if (act.kind === 'repair') repair(act.target);
    else if (act.kind === 'collect') onSparkleCollect();
    else if (act.kind === 'meet') setSelected(act.who);
    else if (act.kind === 'quest') setSelected('flag');
    else if (act.kind === 'open') setSelected('store');
    else if (act.kind === 'mine') {
      mineUntil.current = Date.now() + MINE_MS;
      mineTarget.current = act.id;
      setMineId(act.id);
    } else if (act.kind === 'chop') {
      const tree = pineById(act.id, woods);
      if (tree) startChop(tree);
    } else if (act.kind === 'full') say(`${fullText(useKidsStore.getState(), packMax(useKidsStore.getState())) ?? ''} Empty it at the Storage Hall.`.trim());
    else say('Nothing to do here. Walk to a tree or the gold arrow first.');
  };

  const handleTap = (locX: number, locY: number) => {
    if (world.w <= 0) return;
    const wx = locX / scale - camNow.current.x;
    const wy = locY / scale - camNow.current.y;
    const px = (wx / world.w) * 100;
    const py = (wy / world.h) * 100;
    // Friends stand in front of the hut, so they get the tap first.
    for (const pad of friendsHere) {
      if (hitPct(px, py, pad.x, pad.y, 52, world.w, world.h)) {
        setSelected(pad.id);
        return;
      }
    }
    if (hitPct(px, py, town.plots.store.x, town.plots.store.y, hallSize, world.w, world.h)) {
      if (carryTotal > 0 && nearHall(posRef.current, town)) storing.current = true;
      else setSelected('store');
      return;
    }
    for (const plan of plans) {
      if (plan.level < 1 || plan.status === 'maxed') continue;
      const pad = padFor(plan.site, plan.level, town);
      if (hitPct(px, py, pad.x, pad.y, Math.max(plotPx(world.w, pad.size) - 8, PAD_TAP / scale - 16), world.w, world.h)) {
        setSelected(plan.site as FieldTarget);
        return;
      }
    }
    const helper = helpersRef.current.find((h) => hitPct(px, py, h.x, h.y, 28, world.w, world.h));
    if (helper) {
      setSelected(helper.id);
      return;
    }
    // Tapping the dragon stone tells how it came up again.
    if (stoneUp && hitPct(px, py, town.stone.x, town.stone.y - (STONE.h * scale) / 2, stonePx, world.w, world.h)) {
      wakeClips();
      playScene('stone');
      return;
    }
    // The flag stands close to the hut, so it gets the tap before the buildings.
    if (hitPct(px, py, town.flag.x, town.flag.y, 40, world.w, world.h)) {
      setSelected('flag');
      return;
    }
    for (const { site } of plans) {
      if (site.startsWith('tower-') || outpostIndex(site) >= 0) continue;
      const at = town.plots[site as PlotId];
      if (!at) continue;
      if (!hitPct(px, py, at.x, at.y, drawnPx(at.w), world.w, world.h)) continue;
      if (site === 'farm' && farmLv > 0 && collectReady) onSparkleCollect();
      else setSelected(site as FieldTarget);
      return;
    }
    const mineHit = woods.mines.find(
      (m) => canMine(m, chopped, revealedMines) && hitPct(px, py, m.x, m.y, MINE_SIZE, world.w, world.h)
    );
    if (mineHit) {
      if (distPct(posRef.current.x, posRef.current.y, mineHit.x, mineHit.y) <= MINE_REACH + 2) {
        doAction();
        return;
      }
      setSelected('mine');
      return;
    }
    for (const slot of town.slots) {
      const lift = (((towers[slot.i] ?? 0) > 0 ? TOWER_LIFT : 0) / world.h) * 100;
      if (hitPct(px, py, slot.x, slot.y - lift, TOWER_TAP, world.w, world.h)) {
        setSelected(`tower-${slot.i}`);
        return;
      }
    }
    for (const plan of plans) {
      const post = outpostIndex(plan.site);
      if (post < 0) continue;
      const lift = ((plan.level > 0 ? TOWER_LIFT : 0) / world.h) * 100;
      if (hitPct(px, py, town.posts[post].x, town.posts[post].y - lift, plan.level > 0 ? TOWER_TAP : 60, world.w, world.h)) {
        setSelected(plan.site);
        return;
      }
    }
    if (ringLevel >= 1) {
      const at = wallPoint(town, { x: px, y: py });
      const slop = (24 / inView.w) * 100;
      const onWall = Math.abs(at.x - px) <= slop && Math.abs(at.y - py) <= slop;
      if (onWall) {
        setSelected('wall');
        return;
      }
    }
    // Only a pine you could chop from here: `doAction` may have something else to do.
    const reachable = new Set(
      woods.pines.filter((t) => distPct(posRef.current.x, posRef.current.y, t.x, t.y) <= CHOP_REACH + 2).map((t) => t.id)
    );
    // Front to back, so the tree you see under your finger is the one that falls.
    const pine = [...woods.pines]
      .reverse()
      .find((p) => !chopped[p.id] && reachable.has(p.id) && pineTapped(p, px, py, world.w, world.h, inView.w));
    if (!pine) return;
    if ((carryingWood < packCap || ringedRef.current.includes(pine.id)) && !chopTarget.current && !mineTarget.current) startChop(pine);
    else doAction();
  };

  const tapRef = useRef(handleTap);
  tapRef.current = handleTap;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          dragged.current = false;
        },
        onPanResponderMove: (_, g) => {
          const mag = Math.hypot(g.dx, g.dy) || 1;
          if (mag > TAP_SLOP) dragged.current = true;
          const scale = Math.min(1, STICK_MAX / mag);
          const kx = g.dx * scale;
          const ky = g.dy * scale;
          fieldStickRef.current = { x: kx / STICK_MAX, y: ky / STICK_MAX };
        },
        onPanResponderRelease: (e) => {
          fieldStickRef.current = { x: 0, y: 0 };
          if (dragged.current) return;
          // A phone browser follows a tap with a click, which would land on the sheet this opens and close it.
          e.preventDefault();
          tapRef.current(e.nativeEvent.locationX, e.nativeEvent.locationY);
        },
        onPanResponderTerminate: () => {
          fieldStickRef.current = { x: 0, y: 0 };
        },
      }),
    []
  );

  const shotU = shot ? Math.min(1, (now - shot.key) / 280) : 0;
  const shotX = shot ? shot.x0 + (shot.x1 - shot.x0) * shotU : 0;
  const shotY = shot ? shot.y0 + (shot.y1 - shot.y0) * shotU : 0;
  const shotDeg = shot ? (Math.atan2(shot.y1 - shot.y0, shot.x1 - shot.x0) * 180) / Math.PI : 0;
  const working = Boolean(chopId || mineId);
  const striking = !working && now - struckAt < STRIKE_MS;
  const heroAction = working ? 'chop' : striking ? 'attack' : walking ? 'walk' : 'idle';
  const heroCycle = { chop: SMALL_CHOP_MS, attack: STRIKE_MS, walk: STEP_MS * (1 + 0.5 * carryLoad({ carryingWood, carryingCoins }, packCap)), idle: IDLE_MS }[heroAction];
  const hero = posRef.current;
  const feetY = hero.y + (world.h > 0 ? (HERO_FEET / world.h) * 100 : 0);
  const inScene = scene === 'stone';
  // The scene's camera: the whole world is moved and made bigger about its own middle.
  const { stone: stoneAt, gate: gateX, ring: { b: southY }, plots: { castle: hutAt }, flag: quillAt } = town;
  const [stoneX, stoneY, wideX, wideY] = [stoneAt.x, stoneAt.y, (hutAt.x + quillAt.x) / 2, (hutAt.y + quillAt.y) / 2];
  const sceneShot = useMemo(
    () =>
      inScene && world.w > 0
        ? stoneShot(
            { x: camXY.x + (world.w * stoneX) / 100, y: camXY.y + (world.h * (stoneY - (STONE.h * scale) / 2)) / 100 },
            { x: camXY.x + (world.w * gateX) / 100, y: camXY.y + (world.h * southY) / 100 },
            { x: camXY.x + (world.w * wideX) / 100, y: camXY.y + (world.h * wideY) / 100 },
            stonePx,
            view,
            { x: camXY.x + world.w / 2, y: camXY.y + world.h / 2 },
            scale
          )
        : null,
    [inScene, world.w, world.h, camXY.x, camXY.y, stonePx, view, scale, stoneX, stoneY, gateX, southY, wideX, wideY]
  );
  const stone = inScene || stoneUp ? <DragonStone at={town.stone} worldW={world.w} worldH={world.h} scale={scale} rising={inScene} pulled={hasSword} /> : null;
  const pinesShown = world.w > 0 ? woods.pines.filter((p) => pineInView(p, camXY, view, world, inView.w)) : [];

  // Blink has to join before the gold can be looked for.
  const mineOpen = Boolean(chapter.winMine && recruited.includes('blink') && !farGoldFound({ revealedMines }));
  const goalsLeft = done ? [] : levelGoals(chapter, progress).filter((g) => !g.done && (g.id !== 'mine' || mineOpen));
  const goal = nextForGoals(buildSnap, done ? [] : levelGoals(chapter, progress).filter((g) => !g.done), town, hero);
  const errand = errandOf({ resources, carryingWood, carryingCoins, recruited, heroXp, questsDone, levelsSeen, buildingLevels }, goalsLeft);
  // A new land needs its towers first. Someone who has begun at the place goes on there.
  const townFirst = spotStage === 0 && goalsLeft.some((g) => g.id === 'towers');
  const seekSpot = Boolean(chapter.winSpot && spot && spotStage < 2 && !errand?.first && !townFirst);
  const seekMine = mineOpen && !errand?.first;
  /** Trees the goal asks for, ringed in gold. */
  const ringed = seekSpot && spotStage === 0 ? woods.cover : seekMine ? woods.mines[0].cover : [];
  ringedRef.current = ringed;
  /** Pines with gold under them sparkle a little, so it can be found. */
  const glints = pinesShown.filter((p) => !chopped[p.id] && woods.mines.some((m) => m.cover.includes(p.id) && !canMine(m, chopped, revealedMines)));

  const act = actionNow();
  const busyNow = Boolean(chopId || mineId);
  const aimId = chopId ?? (act.kind === 'chop' ? act.id : undefined);
  const full = fullText({ carryingWood, carryingCoins }, packCap);
  const under = planUnder(hero, plans, town);
  const does = chopId
    ? DOES.chop
    : mineId
      ? DOES.mine
      : act.kind === 'build'
        ? { glyph: '🔨', label: act.plan.level ? 'Upgrade' : 'Build' }
        : act.kind === 'spot'
          ? { glyph: spot?.glyph ?? '🔨', label: spot?.verb ?? 'Give' }
        : act.kind === 'fight'
          ? { glyph: WEAPON[avatar], label: 'Fight' }
          : act.kind === 'idle'
            ? { glyph: WEAPON[avatar], label: 'Action' }
            : DOES[act.kind];
  const lit = busyNow || (act.kind !== 'idle' && act.kind !== 'full');

  const missing = spotLines
    .filter((l) => l.have < l.need)
    .map((l) => ({ food: 'food from the farm', wood: 'wood from the pines', coins: 'coins from trolls' })[l.kind])
    .join(' and ');

  const mineFound = campMineFound({ revealedMines });
  let hint = 'Everything is built!';
  const raiders = alive.filter((f) => !f.still);
  const inCamp = raiders.filter((f) => inWalls(town.ring, town.yards, f));
  if (raiders.length) {
    const { name, many } = namesOf(inCamp.length ? inCamp : raiders);
    hint = `${name} ${many ? 'are' : 'is'} ${inCamp.length ? 'in your camp' : 'coming'}! Follow the red arrow and walk up to shoo ${many ? 'them' : 'it'}.`;
  }
  else if (under && !canPay(under)) hint = `This square needs more. ${findText(under, mineFound)}`;
  else if (seekSpot) hint = spotStage === 1 && spot!.cost && !spotReady(spotLines) ? `You need more ${missing}.` : spot!.hints[spotStage];
  else if (seekMine) hint = 'Blink sees gold! Follow the gold arrow and chop the pines with a gold ring.';
  else if (errand) hint = full ? `${full} Follow the gold arrow to the Storage Hall.` : errand.hint;
  else if (goal?.status === 'ready') hint = 'You have enough! Follow the arrow and stand on the square.';
  else if (full) hint = `${full} Follow the gold arrow to the Storage Hall.`;
  else if (goal) hint = findText(goal, mineFound);
  else if (done) hint = 'The keep is yours.';
  else hint = 'Look at the goal above.';

  const down = town.slots.find((slot) => towers[slot.i] > 0 && (towerHp[slot.i] ?? 1) <= 0);
  const wallDown = ringLevel >= 1 && wallSides(town).some((side) => (wallHp[side] ?? 1) <= 0);
  const minesOpen = woods.mines.filter((m) => canMine(m, chopped, revealedMines)).sort((a, b) => distPct(hero.x, hero.y, a.x, a.y) - distPct(hero.x, hero.y, b.x, b.y));
  const guide = nowOf({
    act,
    teach: !walked && levelsSeen === 0 && !choppedTrees.length && towers.every((n) => !n),
    raid: raiders.length ? { ...namesOf(inCamp.length ? inCamp : raiders), inCamp: inCamp.length > 0 } : null,
    broken: down ? { what: 'tower', at: down } : wallDown ? { what: 'wall', at: wallPoint(town, hero) } : null,
    under: under ? { plan: under, canPay: canPay(under), spent: spentPad.current === under.site } : null,
    spot: seekSpot && spot ? { def: spot, stage: spotStage, cost: spotLines } : null,
    hiddenGold: seekMine ? woods.mines[0] : null,
    errand,
    plan: goal,
    town,
    raidsLeft: goalsLeft.some((g) => g.id === 'raids'),
    carrying: { wood: carryingWood, coins: carryingCoins },
    unloading: carryTotal > 0 && onPad(hero, hallPad(town)),
    room: carryRoom({ carryingWood, carryingCoins }, packCap),
    wood: carryingWood + resources.wood,
    farm: farmLv > 0,
    pine: nearestTree(hero.x, hero.y, Infinity, chopped, woods),
    mine: minesOpen[0],
  });

  // Points the way when there is somewhere to go: down onto it, or from the edge when it is out of view.
  const pointAt = guide.at;
  // It stays until the hero is really there: on the square itself, or in reach of a pine or a mine, which is ringed then.
  const arrived = !pointAt
    ? false
    : 'size' in pointAt
      ? onPad(hero, pointAt)
      : pointAt === spot?.pad
        ? onSpotPad(hero, spot)
        : distPct(hero.x, hero.y, pointAt.x, pointAt.y) < (act.kind === 'chop' || act.kind === 'mine' ? CHOP_REACH + 2 : 3);
  let pointer: { x: number; y: number; deg: number } | null = null;
  if (pointAt && world.w > 0 && !selected && !arrived) {
    const tx = ((pointAt.x / 100) * world.w + camXY.x) * scale;
    const ty = ((pointAt.y / 100) * world.h + camXY.y) * scale;
    const x = Math.max(30, Math.min(box.width - 30, tx));
    const y = Math.max(STRIP_PX + 76, Math.min(box.height - 170, ty));
    const away = Math.hypot(tx - x, ty - y) > 24;
    pointer = away
      ? { x, y, deg: (Math.atan2(ty - y, tx - x) * 180) / Math.PI }
      // Close above a square, so it can't be taken for the building behind it.
      : { x: tx, y: ty - ('size' in pointAt ? (pointAt.size / 200) * inView.w + 26 : 70) + (now % 700 < 350 ? 0 : 6), deg: 90 };
  }
  const usableW = 'at' in act ? (act.at === town.plots.store ? hallSize : act.kind === 'meet' || act.kind === 'quest' ? 64 : drawnPx(7)) : 0;
  /** How far the archers shoot: clear for the tower you stand at or have open, faint for all of them while a raid is on. */
  const ranges = [...town.slots.map((s) => ({ ...s, level: (towerHp[s.i] ?? 1) > 0 ? towers[s.i] : 0 })), ...town.posts.map((s, k) => ({ ...s, level: postRanks[k] }))]
    .filter((s) => s.level > 0)
    .map((s) => ({
      ...s,
      px: (towerRange(s.level, towerExtra(buildingLevels)) / 100) * world.w,
      clear: distPct(hero.x, hero.y, s.x, s.y) <= NEAR_TOWER || selected === (s.i < 4 ? `tower-${s.i}` : `outpost-${s.i - 4}`),
    }))
    .filter((s) => s.clear || raiders.length > 0);
  const felledPine = felled ? pineById(felled.id, woods) : undefined;

  const renderPine = (p: ForestPine) => {
    const inFront = p.y > feetY;
    const faded =
      inFront &&
      (pineHides(p, hero.x, hero.y, world.w, world.h, inView.w) ||
        alive.some((f) => pineHides(p, f.x, f.y, world.w, world.h, inView.w)) ||
        drops.some((d) => pineHides(p, d.x, d.y, world.w, world.h, inView.w)));
    return (
      <Pine
        key={p.id}
        pine={p}
        map={chapter.n}
        worldW={inView.w}
        chopped={!!chopped[p.id]}
        faded={faded}
        tilt={chopId === p.id ? (now % 160 < 80 ? -6 : 6) : 0}
        aimed={aimId === p.id || ringed.includes(p.id)}
      />
    );
  };

  const spotArt = spot ? (
    <Image
      key={`spot-${spot.id}`}
      source={SPOT_ART[spot.id][spotDone ? 1 : 0]}
      style={{
        position: 'absolute',
        left: `${spot.x}%`,
        top: `${spot.y}%`,
        width: spotPx,
        height: spotPx,
        marginLeft: -spotPx / 2,
        marginTop: -spotPx * SPOT_RISE,
      }}
      resizeMode="contain"
    />
  ) : null;

  const renderMine = (mine: MineDef) => {
    const cooling = now < (mineCool[mine.id] ?? 0);
    const digging = mineId === mine.id;
    return (
      <View
        key={mine.id}
        style={{
          position: 'absolute',
          left: `${mine.x}%`,
          top: `${mine.y}%`,
          width: MINE_SIZE,
          height: MINE_SIZE,
          marginLeft: -MINE_SIZE / 2,
          marginTop: -MINE_SIZE / 2,
          alignItems: 'center',
          opacity: cooling ? 0.72 : 1,
          // In front of the hero, its name lies over the wall of its yard.
          zIndex: mine.y > feetY ? 4 : 0,
        }}
      >
        <Image
          source={MINE_ART}
          style={{
            width: MINE_SIZE,
            height: MINE_SIZE,
            transform: digging ? [{ rotate: now % 160 < 80 ? '-4deg' : '4deg' }] : undefined,
          }}
          resizeMode="contain"
        />
        {!cooling && !digging ? <Text style={styles.sparkle}>✨</Text> : null}
        <View style={styles.mineTag}>
          <Text style={[styles.mineName, nameSize(11, scale)]}>Gold Mine</Text>
        </View>
      </View>
    );
  };

  /** What stands in the woods, and the baker, from back to front. The hero is drawn between what is behind them and what is in front. */
  const standing = [
    ...pinesShown.map((p) => ({ y: p.y, node: renderPine(p) })),
    ...(spot && world.w > 0 ? [{ y: spot.y + (spotBase(spot.id, spotDone, ((hero.x - spot.x) / 100) * (world.w / spotPx)) * spotPx * 100) / world.h, node: spotArt }] : []),
    ...(town.baker && buildingLevels.bakery > 0 && world.w > 0 ? [{ y: town.baker.y, node: <Baker key="baker" worldW={inView.w} x={town.baker.x} y={town.baker.y} /> }] : []),
    ...woods.mines.filter((mine) => canMine(mine, chopped, revealedMines) && revealedSet.has(mine.tile)).map((mine) => ({ y: mine.y, node: renderMine(mine) })),
  ].sort((a, b) => a.y - b.y);

  return (
    <View
      style={styles.fieldBox}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBox((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
      }}
    >
      <View style={[styles.viewport, HOLD_STILL]} {...panResponder.panHandlers}>
        <FieldScale.Provider value={scale}>
        <View style={[styles.scaled, view, { transform: [{ scale }] }]}>
        <Animated.View style={[styles.world, { width: world.w, height: world.h, left: camXY.x, top: camXY.y }, sceneShot]}>
          <Ground worldW={world.w} n={chapter.n} revealed={revealedSet} map={map} yards={town.yards} />

          {spot?.id === 'bumble' && spotStage < 2 ? (
            <Text style={[styles.snore, { left: `${spot.x - 5}%`, top: `${spot.y - 7 - (now % 2000) / 1200}%`, opacity: 1 - (now % 2000) / 2200 }]}>
              z Z z
            </Text>
          ) : null}
          {spot?.pad && spotLines.length ? (
            <SpotPad
              name={spot.verb}
              cost={spotLines}
              x={spot.pad.x}
              y={spot.pad.y}
              size={plotPx(world.w, PLOT_SIZE)}
              active={onSpotPad(hero, spot)}
              ready={spotReady(spotLines)}
            />
          ) : null}

          {ringLevel >= 1
            ? wallSides(town).map((side) => (
                <WallSide
                  key={`wall-${side}`}
                  walls={town}
                  side={side}
                  rank={ringLevel}
                  look={wallLook(wallHp[side], maxWallEdgeHp(ringLevel))}
                  flash={runes.side === side && now - runes.at < RUNE_FLASH_MS}
                  worldW={world.w}
                  worldH={world.h}
                />
              ))
            : null}

          {ringLevel >= 1
            ? gateways(town).map((gate, i) => (
                <Gate
                  key={`gate-${i}`}
                  x={Math.round((gate[0] / 100) * world.w)}
                  y={Math.round((town.ring.b / 100) * world.h)}
                  w={Math.round((gate[1] / 100) * world.w) - Math.round((gate[0] / 100) * world.w)}
                  size={i ? DOOR_POST : 1}
                  rank={ringLevel}
                  look={wallLook(wallHp[3], maxWallEdgeHp(ringLevel))}
                  open={gateOpen(gate, town.ring.b, hero, raiders) || helpersRef.current.some((h) => opensGate(h, gate, town.ring.b))}
                />
              ))
            : null}

          {ringLevel >= 1
            ? wallSides(town).map((side) => {
                const runs = wallRuns(town, side);
                const last = runs[runs.length - 1];
                // In the middle of a side, on the gate on the south, and at the far end of a mine yard.
                const at =
                  side === 3
                    ? { x: town.gate, y: last.y }
                    : { x: last.x + (last.flat ? last.length / 2 : 0), y: last.y + (last.flat ? 0 : last.length / 2) };
                return (
                  <View key={`whp-${side}`} style={{ position: 'absolute', left: `${at.x}%`, top: `${at.y}%`, marginLeft: -20, marginTop: side === 3 ? -7 : 6, zIndex: 5 }}>
                    <HpMark hp={wallHp[side]} max={maxWallEdgeHp(ringLevel)} />
                  </View>
                );
              })
            : null}

          {ranges.map((r) => (
            <View
              key={`range-${r.i}`}
              style={[
                styles.towerRing,
                { left: `${r.x}%`, top: `${r.y}%`, width: r.px * 2, height: r.px * 2, marginLeft: -r.px, marginTop: -r.px, borderRadius: r.px, opacity: r.clear ? 1 : 0.55 },
              ]}
            />
          ))}

          {'at' in act ? (
            <View
              style={[
                styles.usable,
                {
                  left: `${act.at.x}%`,
                  top: `${act.at.y}%`,
                  width: usableW,
                  height: usableW * 0.6,
                  marginLeft: -usableW / 2,
                  marginTop: -usableW * 0.1,
                },
              ]}
            />
          ) : null}

          {plans
            // Towers wait for the hut without a square of their own, but a fallen one's says to repair it. The hut's says what it is waiting for.
            .filter((plan) => plan.level > 0 && plan.status !== 'maxed' && (plan.status !== 'locked' || plan.site === 'castle' || (plan.site.startsWith('tower-') && plan.lock !== '')))
            .map((plan) => {
              const pad = padFor(plan.site, plan.level, town);
              return (
                <FillPad
                  key={`pad-${plan.site}`}
                  plan={plan}
                  x={pad.x}
                  y={pad.y}
                  size={plotPx(world.w, pad.size)}
                  active={under === plan}
                />
              );
            })}
          <HallPad
            x={town.pads.store.x}
            y={town.pads.store.y}
            size={drawnPx(hallPad(town).size)}
            active={onPad(hero, hallPad(town))}
            carrying={carryTotal > 0}
          />

          {plans.filter((plan) => !plan.site.startsWith('tower-') && outpostIndex(plan.site) < 0).map((plan) => {
            const { site } = plan;
            const at = town.plots[site as PlotId];
            if (!at) return null;
            const id = site as BuildingId;
            const size = plotPx(world.w, plan.level > 0 ? at.w * scale : padFor(site, 0, town).size);
            return (
              <BuildSpot key={site} plan={plan} x={at.x} y={at.y} w={size} h={size} active={under === plan}>
                {plan.level > 0 ? (
                  <HpMark hp={buildingHp[id] ?? maxBuildingHp(id, plan.level)} max={maxBuildingHp(id, plan.level)} />
                ) : null}
                {site === 'farm' && plan.level > 0 && collectReady ? (
                  <Text style={[styles.collectTag, { top: -size }, nameSize(11, scale)]}>Tap to collect</Text>
                ) : null}
              </BuildSpot>
            );
          })}

          <View
            style={[
              styles.store,
              {
                left: `${town.plots.store.x}%`,
                top: `${town.plots.store.y}%`,
                width: hallSize,
                height: hallSize,
                marginLeft: -hallSize / 2,
                marginTop: -hallSize / 2,
              },
            ]}
          >
            <Image source={HALL_ART} style={{ width: hallSize, height: hallSize }} resizeMode="contain" />
            <View style={[styles.storeTag, inScene && { opacity: 0 }]}>
              <Text style={[styles.storeName, nameSize(12, scale)]} numberOfLines={1}>
                Storage Hall
              </Text>
            </View>
          </View>

          {town.slots.map((slot) => {
            const plan = plans.find((q) => q.site === `tower-${slot.i}`)!;
            const lv = plan.level;
            const max = maxTowerHp(true, lv);
            const hp = towerHp[slot.i] ?? max;
            return (
              <View
                key={`tw-${slot.i}`}
                style={[styles.towerHold, { left: `${slot.x}%`, top: `${slot.y}%`, marginTop: lv > 0 ? -TOWER_LIFT : 0, zIndex: lv > 0 ? 4 : 0 }]}
              >
                <BuildSpot
                  plan={plan}
                  x={0}
                  y={0}
                  w={lv > 0 ? TOWER_W : drawnPx(CORNER_SIZE)}
                  h={lv > 0 ? TOWER_H : drawnPx(CORNER_SIZE)}
                  active={under === plan}
                  faded={lv > 0 && hp <= 0}
                  art={
                    <GuardTower
                      level={lv}
                      index={slot.i}
                      manned={hp > 0}
                      frozen={(frozen[slot.i] ?? 0) > now}
                      aim={aimFrom(slot, towerTarget(slot, lv, hp, foes, towerExtra(buildingLevels)), world)}
                      shotAt={towerShot?.tower === slot.i ? towerShot.at : 0}
                    />
                  }
                >
                  {lv > 0 ? <HpMark hp={hp} max={max} /> : null}
                </BuildSpot>
              </View>
            );
          })}

          {plans.map((plan) => {
            const post = outpostIndex(plan.site);
            if (post < 0) return null;
            const slot = town.posts[post];
            const rank = postRanks[post];
            return (
              <View
                key={plan.site}
                style={[styles.towerHold, { left: `${slot.x}%`, top: `${slot.y}%`, marginTop: rank > 0 ? -TOWER_LIFT : 0, zIndex: rank > 0 ? 4 : 0 }]}
              >
                <BuildSpot
                  plan={plan}
                  x={0}
                  y={0}
                  w={rank > 0 ? TOWER_W : drawnPx(CORNER_SIZE)}
                  h={rank > 0 ? TOWER_H : drawnPx(CORNER_SIZE)}
                  active={under === plan}
                  art={
                    <GuardTower
                      level={rank}
                      index={slot.i}
                      manned
                      frozen={(frozen[slot.i] ?? 0) > now}
                      aim={aimFrom(slot, towerTarget(slot, rank, 1, foes, towerExtra(buildingLevels)), world)}
                      shotAt={towerShot?.tower === slot.i ? towerShot.at : 0}
                    />
                  }
                />
              </View>
            );
          })}

          {friendsHere.map((pad) => {
            const hero = HEROES.find((h) => h.id === pad.id);
            return (
              <View
                key={`court-${pad.id}`}
                style={{
                  position: 'absolute',
                  left: `${pad.x}%`,
                  top: `${pad.y}%`,
                  width: 52,
                  height: 64,
                  marginLeft: -26,
                  marginTop: -32,
                  alignItems: 'center',
                  // Drawn before the hero, so without a lift the hero stands in front.
                  zIndex: pad.y + (HERO_FEET / world.h) * 100 > feetY ? 5 : 0,
                }}
              >
                {inScene ? null : <View style={styles.courtPad} />}
                <Sprite who={pad.id} action="idle" size={48} cycleMs={IDLE_MS} />
                <Text style={[styles.courtTag, nameSize(10, scale), inScene && { opacity: 0 }]} numberOfLines={1}>
                  {hero?.name ?? pad.id}
                </Text>
              </View>
            );
          })}

          <QuillCamp worldW={inView.w} flag={town.flag} telling={inScene || (!!errand && errand.at === town.flag)} />
          {feetY >= town.stone.y ? stone : null}

          {standing.filter((s) => s.y <= feetY).map((s) => s.node)}

          {drops.map((drop) => (
            <View
              key={drop.id}
              style={{
                position: 'absolute',
                left: `${drop.x}%`,
                top: `${drop.y}%`,
                width: 22,
                height: 22,
                marginLeft: -11,
                marginTop: -11,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {drop.kind === 'coin' ? <View style={styles.groundCoin} /> : <View style={styles.groundLog} />}
            </View>
          ))}

          {foes.map((e) => (
            <Troll key={e.id} foe={e} size={TROLL_SIZE} targeted={targetId === e.id} middle={town.centre.x} />
          ))}

          {helpers.map((h) => (
            <CampHelper key={h.id} id={h.id} face={h.face} doing={h.doing} struckAt={h.struckAt} wood={h.wood} at={helperAt[h.id]} />
          ))}

          <Animated.View
            style={[
              styles.rings,
              { transform: [{ translateX: partyAnim.x }, { translateY: partyAnim.y }] },
            ]}
          >
            <View
              style={[
                styles.rangeRing,
                inScene && { opacity: 0 },
                {
                  width: reachPx * 2,
                  height: reachPx * 2,
                  marginLeft: -reachPx,
                  marginTop: -reachPx,
                  borderRadius: reachPx,
                },
              ]}
            />
            <View style={styles.footRing} />
          </Animated.View>

          <Animated.View
            style={[
              styles.heroWrap,
              {
                transform: [
                  { translateX: Animated.add(partyAnim.x, -HERO_SIZE / 2) },
                  { translateY: Animated.add(partyAnim.y, -HERO_SIZE / 2) },
                ],
              },
            ]}
          >
            <Backpack wood={carryingWood} coins={carryingCoins} max={packCap} size={HERO_SIZE} dir={face} hop={(walking || working) && now % 220 < 110 ? -2 : 0} />
            <View style={styles.heroArt}>
              {inScene ? (
                <SceneHero who={avatar} size={HERO_SIZE} />
              ) : (
                <KeeperHero
                  who={avatar}
                  hasSword={hasSword}
                  out={swordOut(avatar, now, struckAt, firedAt)}
                  action={heroAction}
                  size={HERO_SIZE}
                  dir={face}
                  cycleMs={heroCycle}
                  take={striking ? struckAt : 0}
                />
              )}
            </View>
            <LevelUpBurst id={avatar} size={HERO_SIZE} />
            {mineId ? <Text style={styles.chopFx}>🪙</Text> : null}
            {under ? <PayTag plan={under} /> : null}
            {spot?.pad && spotLines.length && onSpotPad(hero, spot) ? <PayTag plan={{ name: spot.name, cost: spotLines }} /> : null}
            {spot?.id === 'kitten' && spotStage === 1 ? (
              <Image source={KITTEN_ART} style={[styles.kitten, { left: face > 0 ? 44 : -10 }]} resizeMode="contain" />
            ) : null}
          </Animated.View>

          {feetY < town.stone.y ? stone : null}
          {standing.filter((s) => s.y > feetY).map((s) => s.node)}
          {glints.map((p, i) => (
            <Text
              key={`glint-${p.id}`}
              style={[styles.glint, { left: `${p.x}%`, top: `${p.y - 3.4}%`, opacity: 0.35 + 0.65 * Math.abs(Math.sin(now / 450 + i * 1.3)) }]}
            >
              ✨
            </Text>
          ))}
          {felled && felledPine ? (
            <FallingPine key={felled.id} pine={felledPine} map={chapter.n} worldW={inView.w} away={felled.away} />
          ) : null}

          {towerShot ? <TowerArrow key={towerShot.at} shot={towerShot} world={world} /> : null}
          {shot ? (
            <View
              style={[styles.shot, { left: `${shotX}%`, top: `${shotY}%`, transform: [{ rotate: `${shot.arrow ? shotDeg : 0}deg` }] }]}
            >
              {shot.arrow ? <Arrow /> : <Text style={styles.shotGlyph}>{WEAPON[avatar]}</Text>}
            </View>
          ) : null}
          {helpShot && now - helpShot.key < 300 ? (
            <View
              style={[
                styles.shot,
                {
                  left: `${helpShot.x0 + (helpShot.x1 - helpShot.x0) * Math.min(1, (now - helpShot.key) / 280)}%`,
                  top: `${helpShot.y0 + (helpShot.y1 - helpShot.y0) * Math.min(1, (now - helpShot.key) / 280)}%`,
                  transform: [{ rotate: `${(Math.atan2(helpShot.y1 - helpShot.y0, helpShot.x1 - helpShot.x0) * 180) / Math.PI}deg` }],
                },
              ]}
            >
              <Arrow />
            </View>
          ) : null}
          {flies.map((f) => (
            <FlyingPiece key={f.id} fly={f} world={world} />
          ))}
          {loot ? (
            <Text style={[styles.float, { left: `${loot.x}%`, top: `${loot.y}%` }]}>{`+${loot.n} 🪙`}</Text>
          ) : null}
          {floats ? (
            <Text style={[styles.float, { left: `${town.plots.farm.x}%`, top: `${town.plots.farm.y}%` }]}>
              {`+${floats.food} 🍎${floats.coins ? ` +${floats.coins} 🪙` : ''}`}
            </Text>
          ) : null}
          {fire ? (
            <View key={fire.at} style={{ position: 'absolute', left: `${fire.x}%`, top: `${fire.y}%`, width: 0, height: 0 }}>
              <FireRing px={(DRAGONFIRE.reach / 100) * world.w} />
            </View>
          ) : null}
          {inScene ? (
            <StoneSceneField
              at={town.stone}
              worldW={world.w}
              worldH={world.h}
              scale={scale}
              gate={{ x: town.gate, y: town.ring.b }}
              hero={{ who: avatar, x: town.stand.x, y: town.stand.y, px: HERO_SIZE }}
            />
          ) : null}
        </Animated.View>
        </View>
        </FieldScale.Provider>
      </View>

      <Weather map={map} width={box.width} height={box.height} now={now} />

      <LinearGradient colors={['rgba(180, 214, 224, 0)', 'rgba(180, 214, 224, 0.5)']} style={styles.mist} />

      {inScene ? null : (
        <>
      <GuideStrip
        plan={seekSpot || seekMine || errand ? null : goal}
        quest={seekSpot && spot ? { title: spot.goal.short, art: spot.id === 'kitten' ? KITTEN_ART : SPOT_ART[spot.id][spot.id === 'far-tower' ? 1 : 0], cost: spotLines } : errand && !seekMine ? { title: errand.title, art: errand.hero ? HERO_ART[errand.hero] : errand.first ? QUILL_ART : undefined, cost: errand.cost } : undefined}
        say={guide.say}
        hint={hint}
        wall={nextWall(buildSnap)}
        onPlan={() => goal && setSelected(goal.site)}
      />

      {pointer ? (
        <View style={[styles.pointer, { left: pointer.x - 22, top: pointer.y - 22 }]}>
          <Text style={[styles.pointerGlyph, { transform: [{ rotate: `${pointer.deg}deg` }] }]}>➜</Text>
        </View>
      ) : null}

      {selected ? null : <TrollMarkers marks={trollMarks(alive, { x: camXY.x * scale, y: camXY.y * scale }, inView, box, town.ring, town.yards, scale)} now={now} />}

      <View style={styles.avatars}>
        {HEROES.filter((h) => h.id === 'pip' || recruited.includes(h.id)).map((h) => {
          const active = avatar === h.id;
          return (
            <Pressable
              key={h.id}
              accessibilityRole="button"
              accessibilityLabel={active ? `About ${h.name} the ${h.role}` : `Play as ${h.name} the ${h.role}`}
              onPress={() => {
                // A swap has to work in the middle of a raid, so nothing covers the field. Another tap tells about the hero.
                if (active) setSelected(h.id);
                else playAs(h.id);
              }}
              style={styles.avatarBtn}
            >
              <HeroPortrait id={h.id} size={42} selected={active} dimmed={false} />
              <HeroLevelTag id={h.id} />
            </Pressable>
          );
        })}
      </View>

      {inTown(hero) ? null : (
        <Pressable
          style={({ pressed }) => [styles.homeBtn, pressed && styles.homePressed]}
          accessibilityRole="button"
          accessibilityLabel="Back to camp"
          onPress={() => {
            posRef.current = { ...town.home };
            syncAvatar();
          }}
        >
          <Image source={CAMP_ICON} style={styles.homeIcon} resizeMode="contain" />
        </Pressable>
      )}

      <View style={styles.joyWrap}>
        <Joystick
          teach={guide.say === TEACH}
          onVector={(x, y) => {
            stickRef.current = { x, y };
          }}
        />
      </View>

      <ActionButton glyph={does.glyph} label={does.label} lit={lit} wood={carryingWood / packCap} coins={carryingCoins / packCap} onPress={doAction} />
      {hasDragonfire(hasSword) ? <FireButton charge={fireCharge(now, firedAt)} onPress={doFire} /> : null}


        </>
      )}

      {hiding && !inScene ? <TreeFind key={hiding.id} side={hiding.side} map={chapter.n} onDone={letOut} /> : null}

      {selected && !inScene ? <FieldSheet target={selected} onClose={() => setSelected(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldBox: { flex: 1, overflow: 'hidden', backgroundColor: colors.meadowDeep },
  viewport: { flex: 1, overflow: 'hidden' },
  scaled: { position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', pointerEvents: 'none' },
  world: { position: 'absolute', pointerEvents: 'none', backgroundColor: FOREST_FLOOR },
  pointer: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.gold,
    borderWidth: 3,
    borderColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 11,
    pointerEvents: 'none',
  },
  glint: { position: 'absolute', width: 30, marginLeft: -15, textAlign: 'center', fontSize: 20, zIndex: 6 },
  mineTag: { position: 'absolute', top: '88%', width: 100, alignItems: 'center' },
  mineName: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.ink,
    backgroundColor: colors.cream,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  snore: { position: 'absolute', fontFamily: fonts.display, fontSize: 20, color: colors.white, zIndex: 7 },
  kitten: { position: 'absolute', top: 26, width: 32, height: 32 },
  pointerGlyph: { fontSize: 22, lineHeight: 26, color: colors.ink },
  mist: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
    zIndex: 4,
    pointerEvents: 'none',
  },
  towerRing: {
    position: 'absolute',
    borderWidth: 3,
    borderStyle: 'dashed',
    // Blue, so it stands out on every season's ground and is never taken for the hero's own white ring.
    borderColor: '#2F7FD0',
    backgroundColor: 'rgba(47, 127, 208, 0.12)',
  },
  sparkle: { position: 'absolute', top: -18, fontSize: 22 },
  charge: { position: 'absolute', top: -10, fontSize: 12 },
  needStar: { position: 'absolute', top: -8, fontSize: 14, opacity: 0.7 },
  towerHold: { position: 'absolute', width: 0, height: 0 },
  store: { position: 'absolute', alignItems: 'center' },
  storeTag: {
    position: 'absolute',
    top: '84%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.cream,
    borderWidth: 2,
    borderColor: colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 10,
  },
  storeName: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.ink },
  usable: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: 'rgba(242, 193, 78, 0.35)',
  },
  // Over the roof, clear of the square below the farm.
  collectTag: {
    position: 'absolute',
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.white,
    backgroundColor: colors.meadowDeep,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  courtPad: {
    position: 'absolute',
    bottom: 4,
    width: 40,
    height: 18,
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 248, 232, 0.7)',
    backgroundColor: 'rgba(255, 248, 232, 0.2)',
  },
  courtTag: {
    marginTop: -2,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.ink,
    backgroundColor: colors.cream,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  bHpTrack: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(43, 58, 66, 0.35)',
    overflow: 'hidden',
    marginTop: 3,
  },
  bHpFill: { height: 5, borderRadius: 3 },
  rings: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  rangeRing: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 248, 232, 0.7)',
  },
  footRing: {
    position: 'absolute',
    width: 46,
    height: 16,
    marginLeft: -23,
    marginTop: 18,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: colors.gold,
    backgroundColor: 'rgba(242, 193, 78, 0.22)',
  },
  heroWrap: { position: 'absolute', left: 0, top: 0, width: HERO_SIZE, height: HERO_SIZE, overflow: 'visible' },
  heroArt: { width: HERO_SIZE, height: HERO_SIZE, zIndex: 2 },
  groundCoin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F2C14E',
    borderWidth: 2,
    borderColor: '#C4922A',
  },
  groundLog: {
    width: 20,
    height: 10,
    borderRadius: 4,
    backgroundColor: '#8B5A2B',
    borderWidth: 1.5,
    borderColor: '#4A2E16',
  },
  chopFx: { position: 'absolute', right: -8, top: -6, fontSize: 20 },
  shot: { position: 'absolute', width: 40, height: 40, marginLeft: -20, marginTop: -26, alignItems: 'center', justifyContent: 'center' },
  shotGlyph: { fontSize: 26 },
  float: {
    position: 'absolute',
    zIndex: 6,
    fontFamily: fonts.displaySemi,
    fontSize: 16,
    color: colors.ink,
    marginLeft: -28,
  },
  avatars: { position: 'absolute', right: 10, top: STRIP_PX + 2, flexDirection: 'row', gap: 6, zIndex: 12 },
  avatarBtn: {
    width: 42,
    alignItems: 'center',
    gap: 2,
    position: 'relative',
  },
  // The same gold medallion as the open tab's, so it reads as one of the game's own buttons.
  homeBtn: {
    position: 'absolute',
    left: 10,
    top: STRIP_PX + 2,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FBE3A4',
    borderWidth: 3,
    borderColor: colors.goldDeep,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 12,
  },
  homePressed: { transform: [{ scale: 0.92 }] },
  homeIcon: { width: 44, height: 44 },
  joyWrap: { position: 'absolute', left: 16, bottom: 18, zIndex: 12 },
});
