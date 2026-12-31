import type { ImageSourcePropType } from 'react-native';
import type { QuestId } from './types';
import { siteArt } from './buildingArt';
import { RUN_ART } from './runArt';
import type { Luck } from '../game/luck';

/** Turn the path stones until a path runs from the camp to the other side. */
export type RoadRules = {
  cols: number;
  rows: number;
  /** How many stones the shortest and longest answer may use. */
  route: [number, number];
  /** What has to be picked up on the way, in any order. */
  stops: ('flour' | 'wood')[];
};

/** Ride a sled away from the trolls on three lanes. */
export type RunRules = {
  /** How long a run lasts when it goes well. */
  seconds: number;
  /** Screens per second, at the start and at the end. */
  speed: [number, number];
  /** Seconds between two rows of things in the way, at the start and at the end. A jump takes `jump` of them. */
  gap: [number, number];
  /** Chance that a row blocks two lanes and not one, at the start and at the end. */
  double: [number, number];
  /** Chance that something low lies in the free lane too, so steering is not enough. */
  low: [number, number];
  /** Chance that a row is a fallen tree across the whole road, which has to be jumped. */
  bar: [number, number];
  /** Seconds in the air. */
  jump: number;
  /** Logs on the sled. Every bump costs one, and the last one ends the run. */
  logs: number;
  /** A lost log lies on the road after every so many rows. */
  logEvery: number;
  /** At least this many rows between two golden logs, and what each is worth in wood after a win. A normal log is 1. */
  goldEvery: number;
  goldWood: number;
};

/** Match three jewels to break the locks behind them before the moves run out. */
export type JewelRules = {
  /** One string for each row of the board: x has a lock behind it. */
  gate: string[];
  kinds: number;
  moves: number;
  /** Moves the die adds or takes. */
  luck: Record<Luck, number>;
};

/** Tap the trolls that pop up before they take the straw. Pairs are at the start and at the end. */
export type ThiefRules = {
  seconds: number;
  holes: number;
  /** Seconds between two of them, and how long each stays up. */
  gap: [number, number];
  up: [number, number];
  /** Chance of a carrot, and of a troll with a pot on its head. */
  carrots: [number, number];
  pots: [number, number];
  /** Bundles that can be lost. The last one ends the try. */
  straw: number;
  luck: Record<Luck, number>;
};

/** Slide the rocks away until the dragon stone can come out at the top. */
export type SlideRules = {
  /** Piles to pick from, see `readPile`. A low roll gets a hard one. */
  piles: string[];
  hardPiles: string[];
  /** Rocks that may be smashed. */
  luck: Record<Luck, number>;
};

/** What a boss can do on its turn. */
export type BossMoveId = 'fist' | 'rocks' | 'skin' | 'quake';

/** A fight in turns with dice and spells, see src/game/bossFight.ts. The heroes' moves are in src/game/spells.ts. */
export type BossRules = {
  name: string;
  /** What has to be knocked out of the boss. */
  grumps: number;
  /** Hearts of the heroes, and how many more each friend in the party brings. */
  hearts: number;
  friend: number;
  /** Six-sided dice each of its moves throws. None means that it grows its stone skin back. */
  moves: Record<BossMoveId, { name: string; dice: number }>;
  /** What it does turn after turn, and once it is cross. */
  order: BossMoveId[];
  crossOrder: BossMoveId[];
  /** Attacks that stone skin softens before it crumbles. */
  skin: number;
  luck: Record<Luck, { sparks: number; skin: boolean; /** Turns it sleeps on. */ asleep: number }>;
  /** After a lost try: the share of its grumps that is gone, hearts more, and how many tries that goes on for. */
  easier: { grumps: number; hearts: number; times: number };
};

/** Sneak along the stones past sleeping trolls, one die at a time, see src/game/tiptoe.ts. */
export type TiptoeRules = {
  /** Steps from the first bush to the scale. */
  steps: number;
  /** Which steps lie beside a troll, and how many on each side of it are close too. */
  trolls: number[];
  near: number;
  /** A die that shows this or less snaps a twig, and the same close to a troll. */
  snap: number;
  snapNear: number;
  /** Snaps that wake them all, and how often you can hide. */
  snaps: number;
  hides: number;
  luck: Record<Luck, { sparks: number; hides: number; /** Steps ahead at the start. */ ahead: number }>;
  /** After a lost try: snaps more, and how many tries that goes on for. */
  easier: { snaps: number; times: number };
};

type Words = {
  /** What is going on, told before it starts. */
  story: string;
  /** What has to be done, in one short line. */
  aim: string;
  /** How to do it, as pictures with a few words each. */
  steps: { icon: string; /** Shown in place of the icon. */ art?: ImageSourcePropType; text: string }[];
  won: string;
  /** The die is rolled before each try, and this says what the roll does. */
  die?: Record<Luck, string>;
};

export type MiniGame = Words &
  (
    | { kind: 'road'; rules: RoadRules; goal: string; goalArt: ImageSourcePropType }
    | { kind: 'run'; rules: RunRules; lost: string }
    | { kind: 'jewels'; rules: JewelRules; lost: string }
    | { kind: 'thieves'; rules: ThiefRules; lost: string }
    | { kind: 'slide'; rules: SlideRules }
    | { kind: 'boss'; rules: BossRules; lost: string }
    | { kind: 'tiptoe'; rules: TiptoeRules; lost: string }
  );

/** Quests with a game in them. A quest that isn't here is done with one tap, as before. */
export const MINI_GAMES: Partial<Record<QuestId, MiniGame>> = {
  baker: {
    kind: 'road',
    story: 'The cold wind has blown the path stones around, and nobody can get to the bakery.',
    aim: 'Make a path from the camp to the bakery.',
    steps: [
      { icon: '👆', text: 'Tap a stone to turn it.' },
      { icon: '🟡', text: 'Stones on your path turn gold.' },
      { icon: '🌾', text: 'Pass the flour and the firewood on the way.' },
    ],
    won: 'The oven is hot, and the whole village smells of warm bread!',
    goal: 'Bakery',
    goalArt: siteArt('castle', 2),
    rules: { cols: 5, rows: 5, route: [9, 14], stops: ['flour', 'wood'] },
  },
  sled: {
    kind: 'run',
    story: 'You are riding a sled of firewood down to the village, and trolls have smelled the wood. Go!',
    aim: 'Get the firewood to the village.',
    steps: [
      { icon: '↔️', text: 'Steer round rocks, pines and trolls.' },
      { icon: '⬆️', text: 'Jump over ice and fallen trees.' },
      { icon: '🪵', text: 'Every bump costs a log. Keep at least one!' },
      { icon: '🌟', art: RUN_ART.gold.source, text: 'Golden logs are extra wood. Dare to jump for them?' },
    ],
    won: 'You made it! The village has firewood for tonight.',
    lost: 'The trolls ran off with the wood, very pleased. Nobody is hurt, and there is more wood in the shed.',
    rules: {
      seconds: 40,
      speed: [1.15, 2.3],
      gap: [1.1, 0.68],
      double: [0.4, 0.95],
      low: [0.1, 0.4],
      bar: [0.12, 0.3],
      jump: 0.6,
      logs: 3,
      logEvery: 9,
      goldEvery: 6,
      goldWood: 3,
    },
  },
  gate: {
    kind: 'jewels',
    story:
      'Mira followed the trolls through an old gate, and it slammed shut behind her. Rune locks hold it, and more trolls are on their way back.',
    aim: 'Break all the purple locks.',
    steps: [
      { icon: '👆', text: 'Swap two jewels to line up three.' },
      { icon: '🟪', text: 'Line them up on purple to break the locks.' },
      { icon: '👣', text: 'Every move brings the trolls closer.' },
    ],
    won: 'The last lock cracks and the gate swings open. "I knew somebody would come," says Mira, and picks up her bow.',
    lost: 'The trolls got to the gate first, so you hid in the ferns. Mira is safe behind the bars, and the trolls have wandered off again.',
    die: {
      twist: 'A twig snaps! The trolls heard you, so you have 2 fewer moves.',
      help: 'The trolls stop for a snack. You have 2 extra moves.',
      great: 'The trolls take a wrong turn! You have 5 extra moves.',
    },
    rules: {
      gate: ['..xxx..', '.x...x.', 'x.....x', '.x...x.', '.x...x.', '.x...x.', '.......'],
      kinds: 5,
      moves: 16,
      luck: { twist: -2, help: 2, great: 5 },
    },
  },
  scarecrow: {
    kind: 'thieves',
    story: 'It is a cold night, and the garden trolls want the scarecrow\'s straw for their beds. They have dug holes all over the carrot bed.',
    aim: 'Keep the straw safe until sunrise.',
    steps: [
      { icon: '👆', text: 'Tap the trolls before they duck down.' },
      { icon: '🪣', text: 'A pot on its head? Tap it twice.' },
      { icon: '🥕', text: 'Do not tap the carrots!' },
    ],
    won: 'The last troll dives down its hole, and the scarecrow still has straw in both sleeves. You find some wood they left behind.',
    lost: 'The scarecrow is as flat as a pancake. Good thing the farmer has more straw in the barn.',
    die: {
      twist: 'A windy night. One bundle of straw has blown away already.',
      help: 'The farmer left a spare bundle of straw.',
      great: 'The barn door is open! You have three spare bundles of straw.',
    },
    rules: {
      seconds: 40,
      holes: 12,
      gap: [1.05, 0.5],
      up: [1.7, 1],
      carrots: [0.12, 0.32],
      pots: [0, 0.3],
      straw: 5,
      luck: { twist: -1, help: 1, great: 3 },
    },
  },
  stone: {
    kind: 'slide',
    story: 'Under the grass lies a stone with a dragon carved in it. Whoever buried it did not want it found: rocks are packed in all around it.',
    aim: 'Get the dragon stone out at the top.',
    steps: [
      { icon: '👆', text: 'Drag the rocks out of its way.' },
      { icon: '↔️', text: 'Long rocks slide left and right.' },
      { icon: '↕️', text: 'Tall rocks slide up and down.' },
    ],
    won: 'The stone slides free, and the moss falls off it. A dragon, a flame, and one word nobody has read for a very long time.',
    die: {
      twist: 'It rained last night and the rocks have settled. This is a tricky pile.',
      help: 'The ground is dry, so the rocks slide well.',
      great: 'Pip brought the big hammer! You may smash one rock.',
    },
    rules: {
      piles: [
        '.D..EEGD.CBIGJJCBILLKKB...AFHH..AF..',
        'BCCHDDB..H..JJAGGGKKA.IE....IE.FF...',
        'EEEI.C..AI.C..AFFC...HGBKDDHGBK.JJG.',
        'F..GG.FCLLJH.C.EJHI..EBBIDAK..IDAK..',
        'IIIDDK.CFJJKBCF.HGB...HGB..AHG...AEE',
        '.DDD..BB.HHE..IGGE..IACC...A....FF..',
        'KKHHHG..BBBGLDD.IJL.A.IJE.AC..E..CFF',
        'C.GGG.C..F...DDF...BIIHH.BAEE.JJA...',
        'GGIIHB...AHB.D.AFF.D.....D.CC.EEE...',
        '..II.GDDDC.G..ACFFE.AJJ.E..BB.HHH...',
        '.IIIEBFDHHEBFD..E..DA.GG..A...CCC...',
        'C...KKCIIGGGEEHHH.BBADJJ..ADFF...D..',
      ],
      hardPiles: [
        'GGDD.ECCCB.E.F.BI..FHHI..FA.....A.JJ',
        '.HHB.KJJJBDKCFEED.CFALLI.GA..I.G....',
        'JB....JBFFF.DDII..EHHA..ECCA..GGG...',
        '.IDD..FI.CCCFKK.BB.....G.EEA.G.JJAHH',
        'BGJJJKBGEE.KBGFAIIDDFA..HHF.....CC..',
        'GFBB..GFCCCE...A.EII.A.EHJJ...HKKKDD',
        '.III...CCCF.BBB.FHE.AGGHE.ADD.......',
        '.CG.DD.CG.IFHHBBIFEE.A.J...A.J......',
      ],
      luck: { twist: 0, help: 0, great: 1 },
    },
  },
  golem: {
    kind: 'boss',
    story:
      'When the dragon stone came out of the ground, its old guard woke up. Mossbeard is a golem, made of rock, and he has slept for a hundred years. He is very, very grumpy, and nobody has told him that you are friends.',
    aim: 'Knock out all of his grumps.',
    steps: [
      { icon: '⚔️', text: 'Tap Attack. It also earns you a spark.' },
      { icon: '✨', text: 'Sparks pay for Fire Bolt, Bubble and Heal.' },
      { icon: '🛡️', text: 'Look at "Next". Big hit coming? Tap Bubble!' },
    ],
    won: '"Oh," rumbles Mossbeard. "You are friends of the dragon. Why did nobody say so?" He sits down among his stones, pats the grass beside him, and is asleep before you can answer.',
    lost: 'Everybody is out of puff, so you hide behind a big stone. Mossbeard grumbles, scratches his beard, and forgets what he was cross about.',
    die: {
      twist: 'Oh dear, you stepped on his toe! He starts with his stone skin on.',
      help: 'The old runes are glowing. You start with two sparks.',
      great: 'He is still yawning! He misses his first turn, and you start with three sparks.',
    },
    rules: {
      name: 'Mossbeard',
      grumps: 68,
      hearts: 46,
      friend: 3,
      moves: {
        fist: { name: 'Big Fist', dice: 1 },
        rocks: { name: 'Rock Throw', dice: 2 },
        skin: { name: 'Stone Skin', dice: 0 },
        quake: { name: 'EARTHQUAKE', dice: 4 },
      },
      order: ['fist', 'rocks', 'skin', 'quake'],
      crossOrder: ['quake', 'fist', 'rocks', 'skin', 'rocks'],
      skin: 2,
      luck: {
        twist: { sparks: 1, skin: true, asleep: 0 },
        help: { sparks: 2, skin: false, asleep: 0 },
        great: { sparks: 3, skin: false, asleep: 1 },
      },
      easier: { grumps: 0.1, hearts: 4, times: 4 },
    },
  },
  tiptoe: {
    kind: 'tiptoe',
    story: 'The dragon scale is lovely and warm, so the trolls have carried it off for a pillow. Now they are snoring in the woods, all along the path to it. Tiptoe in and bring it back, and do not wake them.',
    aim: 'Sneak up to the dragon scale.',
    steps: [
      { icon: '🎲', text: 'Tap Roll to walk. But a 1 snaps a twig!' },
      { icon: '🌳', text: 'Tap Hide to save your place. A snap sends you back there.' },
      { icon: '🔴', text: 'On red stones a 2 snaps too. Tap Bubble there.' },
      { icon: '😴', text: 'Too many snaps wake the trolls.' },
    ],
    won: 'You lift the scale, as warm as fresh bread, and tiptoe out again. Behind you a troll turns over and cuddles a pine cone instead.',
    lost: 'The trolls sit up, see you, and get a bigger fright than you did. Everybody runs! Soon they are back, and snoring again.',
    die: {
      twist: 'The leaves are dry tonight, and somebody ate one of the bushes. You can hide one time less.',
      help: 'A firefly comes along to light the way. You start with one spark.',
      great: 'Listen to them snore! You start five steps ahead, with two sparks.',
    },
    rules: {
      steps: 35,
      trolls: [13, 22, 31],
      near: 2,
      snap: 1,
      snapNear: 2,
      snaps: 3,
      hides: 4,
      luck: {
        twist: { sparks: 0, hides: -1, ahead: 0 },
        help: { sparks: 1, hides: 0, ahead: 0 },
        great: { sparks: 2, hides: 0, ahead: 5 },
      },
      easier: { snaps: 1, times: 2 },
    },
  },
};

/** After every lost run the next one is a little slower, down to this share of the speed. */
export const EASIER_STEP = 0.1;
export const EASIEST = 0.6;
