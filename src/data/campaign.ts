import type { BuildingId, HeroId, QuestId, Resources } from './types';

export type Point = { x: number; y: number };

/**
 * A place out in the woods that the map's goal is about, walked through in stages:
 * 0 reach it (shoo its `guards`, chop its `cover`, or pick up what is there), 1 fill its square or carry it home, 2 done.
 */
export interface SpotDef extends Point {
  id: 'patch' | 'kitten' | 'far-tower' | 'bumble';
  name: string;
  /** Width of the picture, in % of the world. */
  w: number;
  /** The square to stand on, in front of the picture. */
  pad?: Point;
  /** Trolls that stay here until they are shooed. */
  guards?: number;
  /** Big pines standing on it, as offsets, to be chopped first. */
  cover?: [number, number][];
  cost?: Partial<Pick<Resources, 'food' | 'wood' | 'coins'>>;
  /** What the action button says on the square. */
  verb: string;
  glyph: string;
  goal: { text: string; short: string };
  /** What to do at stage 0 and at stage 1. */
  hints: [string, string];
  /** The same in a few words, for the line that is always on the screen. */
  now: [string, string];
  /** Shown when stage 1 and stage 2 are reached. */
  news: [string, string];
  /** Pays this quest's reward when it is done. */
  quest?: QuestId;
}

export type Season = 'gold' | 'autumn' | 'frost' | 'snow';

export interface MapDef {
  mine: Point;
  /** A cleared path through the pines, from the camp outwards. */
  trail: Point[];
  spot?: SpotDef;
  /** The ground and the pines. The valley gets colder from map to map. */
  season?: Season;
  /** Mirrors the painted ground, so neighbouring maps don't look the same. */
  flip?: boolean;
  /** Laid over the whole field. */
  tint?: string;
  /** Snowflakes in the air. */
  snow?: number;
}

export type StoryPic = 'hut' | 'mira' | 'patch' | 'stone' | 'lantern' | 'kitten' | 'blink' | 'tower' | 'drum' | 'bumble';

export interface LevelDef {
  n: number;
  name: string;
  pic: StoryPic;
  /** Told when the map opens. */
  story: string;
  /** Told when it is won. */
  ending: string;
  winQuests: QuestId[];
  winLookout?: number;
  winRecruited?: HeroId[];
  winBuildings?: Partial<Record<BuildingId, number>>;
  /** Groups of trolls to shoo on this map. */
  winRaids?: number;
  /** The gold on this map must be found. */
  winMine?: boolean;
  /** The map's spot must be finished. */
  winSpot?: boolean;
  flagQuest?: QuestId;
  /** How many horde waves this chapter sends. */
  hordes: number;
  /** Leads the last of them. */
  boss?: 'thump';
  map: MapDef;
}

/** The whole story. Only the first land is built, see `LEVELS`. */
export const STORY_MAPS = 50;

/** Map from which the hut may grow to each level. */
export const HUT_FROM: Record<number, number> = { 2: 4, 3: 9, 4: 11, 5: 11 };

/**
 * Act 1, "The cold comes down": the Pinewood. Must stay in play order.
 * The camp, the party and the stores go along from map to map; the woods around them are new each time.
 */
export const LEVELS: LevelDef[] = [
  {
    n: 1,
    name: 'Dragonhold Wakes',
    pic: 'hut',
    story:
      'You and Pip find a tumbledown hut in the pines. The valley is getting colder. The baker has no firewood, and trolls creep in to take yours.',
    ending: 'Four towers, a wall, and warm bread in the village. The old camp is awake again.',
    hordes: 2,
    winQuests: ['baker'],
    winLookout: 4,
    flagQuest: 'baker',
    map: { mine: { x: 50, y: 14.67 }, trail: [] },
  },
  {
    n: 2,
    name: 'Ranger at the Gate',
    pic: 'mira',
    story:
      'Mira has followed troll footprints for days. They all lead uphill. The last ones went through an old rune gate, and it slammed shut behind her. Old Quill, by the red flag, knows a way to open it.',
    ending: 'Mira unrolls her map. "They come down from the mountain," she says. "All of them. Something is wrong up there."',
    hordes: 2,
    winQuests: ['gate'],
    flagQuest: 'gate',
    winRaids: 2,
    map: {
      mine: { x: 14, y: 52 },
      trail: [{ x: 50, y: 34 }, { x: 53, y: 26 }, { x: 47, y: 17 }, { x: 52, y: 8 }, { x: 50, y: 0 }],
      season: 'gold',
      flip: true,
    },
  },
  {
    n: 3,
    name: 'Trolls in the Patch',
    pic: 'patch',
    story:
      'Garden trolls are in the village vegetable patch. They leave the carrots alone. They are pulling the straw out of the scarecrow, to sleep on. Old Quill saw it all.',
    ending: 'The patch has a fence again. But why would a troll need a warm bed?',
    hordes: 3,
    winQuests: ['scarecrow'],
    flagQuest: 'scarecrow',
    winSpot: true,
    map: {
      mine: { x: 20, y: 18 },
      trail: [{ x: 73, y: 47.5 }, { x: 77, y: 50.5 }, { x: 81, y: 51 }, { x: 87, y: 52 }],
      season: 'gold',
      tint: 'rgba(255, 140, 60, 0.12)',
      spot: {
        id: 'patch',
        name: 'Vegetable patch',
        x: 87,
        y: 48,
        w: 11,
        pad: { x: 86, y: 55.5 },
        guards: 3,
        cost: { wood: 16 },
        verb: 'Fence',
        glyph: '🔨',
        goal: { text: 'Shoo the garden trolls and fence the patch', short: 'Save the patch' },
        hints: [
          'Trolls are in the vegetable patch! Follow the gold arrow and shoo them.',
          'The trolls are gone. Stand on the square to build a fence.',
        ],
        now: ['Trolls are in the patch! Go and shoo!', 'Go to the square to build a fence.'],
        news: ['The garden trolls ran home, straw and all! Now build a fence.', 'The vegetable patch is safe!'],
        quest: 'garden',
      },
    },
  },
  {
    n: 4,
    name: 'Stones Go Higher',
    pic: 'stone',
    story: 'It is time for a bigger hut and a stone wall. When you dig, the spade hits something hard, under a pile of rocks. Old Quill has a story about that.',
    ending: 'It is a stone carved with a dragon. Under it is one word: DRAGONHOLD. That was the name of this camp, long ago.',
    hordes: 3,
    winQuests: ['stone'],
    flagQuest: 'stone',
    winBuildings: { castle: 2, wall: 2 },
    map: {
      mine: { x: 84, y: 82 },
      trail: [{ x: 50, y: 66 }, { x: 47, y: 74 }, { x: 50.4, y: 83 }, { x: 49, y: 92 }, { x: 50, y: 100 }],
      season: 'autumn',
      flip: true,
    },
  },
  {
    n: 5,
    name: 'Shop on the Path',
    pic: 'lantern',
    story: 'A traveller left a broken lantern at the gate. Build a workshop, so somebody can mend it.',
    ending: 'The first thing the workshop mends is the lantern. It is shaped like a dragon\'s head, and it is very, very old.',
    hordes: 3,
    winQuests: [],
    flagQuest: 'golem',
    winBuildings: { workshop: 1 },
    map: {
      mine: { x: 84, y: 16 },
      trail: [{ x: 28, y: 50.5 }, { x: 24, y: 48 }, { x: 17, y: 52 }, { x: 8, y: 49 }, { x: 0, y: 50 }],
      season: 'autumn',
      tint: 'rgba(255, 150, 80, 0.12)',
    },
  },
  {
    n: 6,
    name: 'Whiskers in the Weeds',
    pic: 'kitten',
    story: 'Whiskers the kitten is lost, deep in the forest, and the nights are cold now. Find Whiskers and bring the little one home.',
    ending: 'Whiskers was asleep on the one warm thing for miles: a dragon scale, as big as a table.',
    hordes: 4,
    winQuests: [],
    winSpot: true,
    map: {
      mine: { x: 86, y: 40 },
      trail: [{ x: 34, y: 66 }, { x: 28, y: 71 }, { x: 25, y: 79 }],
      season: 'autumn',
      flip: true,
      spot: {
        id: 'kitten',
        name: 'Whiskers',
        x: 14,
        y: 85,
        w: 9,
        verb: 'Pick up',
        glyph: '🐱',
        goal: { text: 'Find Whiskers and carry the kitten home', short: 'Bring Whiskers home' },
        hints: [
          'Follow the gold arrow into the deep woods to find Whiskers.',
          'You have Whiskers! Carry the kitten back to camp.',
        ],
        now: ['Follow the arrow to find Whiskers.', 'Carry Whiskers back to camp.'],
        news: ['You found Whiskers, asleep on a warm dragon scale! Carry the kitten home.', 'Whiskers is home!'],
        quest: 'kitten',
      },
    },
  },
  {
    n: 7,
    name: 'Fairy on the Lawn',
    pic: 'blink',
    story:
      'The warm scale draws Blink the Fairy out of the trees. A fairy\'s light can find what is hidden, and Blink smells gold under the pines.',
    ending: 'Blink tells of Emberwing, the dragon who once kept a great hearth burning on the mountain. It warmed the whole valley.',
    hordes: 4,
    winQuests: [],
    flagQuest: 'tiptoe',
    winRecruited: ['blink'],
    winMine: true,
    map: {
      mine: { x: 85, y: 80 },
      trail: [{ x: 68, y: 65 }, { x: 72, y: 70 }, { x: 77, y: 74 }],
      season: 'frost',
      tint: 'rgba(150, 120, 220, 0.12)',
    },
  },
  {
    n: 8,
    name: 'Watch in the Pines',
    pic: 'tower',
    story: 'From a tower in the deeper woods you could see past the trees, all the way up. Clear the ringed pines and build it there.',
    ending: 'There is the mountain! The old songs say its top is golden. It is white, with no fire and no smoke.',
    hordes: 4,
    winQuests: [],
    winSpot: true,
    map: {
      mine: { x: 17, y: 82 },
      trail: [{ x: 72.5, y: 27.5 }, { x: 76, y: 25.5 }, { x: 80, y: 24.5 }],
      season: 'frost',
      flip: true,
      spot: {
        id: 'far-tower',
        name: 'Watch tower',
        x: 85,
        y: 18,
        w: 7,
        pad: { x: 85, y: 24 },
        cover: [[-4, 2], [4, 1.5], [-2, 5], [3, 6], [0.5, 1]],
        cost: { wood: 24, coins: 24 },
        verb: 'Build',
        glyph: '🔨',
        goal: { text: 'Clear the deeper woods and build a watch tower', short: 'Far watch tower' },
        hints: [
          'Follow the gold arrow and chop the pines with a gold ring.',
          'Stand on the square to build the watch tower.',
        ],
        now: ['Chop the trees with a gold ring.', 'Go to the square to build the tower.'],
        news: ['The deeper woods are clear. Now build the watch tower!', 'The watch tower stands! You can see the mountain.'],
      },
    },
  },
  {
    n: 9,
    name: 'Higher Halls',
    pic: 'drum',
    story: 'Boom, boom, boom. A troll called Thump beats a drum, and the raids get bigger. Grow the hut and hold the walls.',
    ending: 'Thump runs off with an armful of wood. The trolls never touched the food. It is wood they want, only wood.',
    hordes: 5,
    boss: 'thump',
    winQuests: [],
    winRaids: 5,
    winBuildings: { castle: 3 },
    map: {
      mine: { x: 50, y: 86 },
      trail: [{ x: 50, y: 24 }, { x: 47, y: 18 }, { x: 52, y: 10 }, { x: 49, y: 0 }],
      season: 'snow',
      snow: 12,
    },
  },
  {
    n: 10,
    name: 'Ogre on the Path',
    pic: 'bumble',
    story:
      'Bumble the ogre is asleep across the only road out of the Pinewood, and nobody can lift an ogre. But everybody wakes up for breakfast.',
    ending:
      '"My cave froze," yawns Bumble. "Everything up there froze." The ogre shuffles aside, and the Berry Path is open.',
    hordes: 5,
    winQuests: [],
    winSpot: true,
    map: {
      mine: { x: 16, y: 20 },
      trail: [{ x: 50, y: 66 }, { x: 48, y: 74 }, { x: 47, y: 82 }, { x: 48, y: 91 }, { x: 50, y: 100 }],
      season: 'snow',
      tint: 'rgba(120, 150, 210, 0.16)',
      flip: true,
      snow: 26,
      spot: {
        id: 'bumble',
        name: 'Bumble the ogre',
        x: 46.5,
        y: 86,
        w: 14,
        pad: { x: 46.5, y: 79.6 },
        cost: { food: 40, wood: 10 },
        verb: 'Cook',
        glyph: '🍳',
        goal: { text: 'Cook breakfast for Bumble the ogre', short: 'Feed Bumble' },
        hints: [
          'Follow the gold arrow to the sleeping ogre.',
          'Stand on the square to cook breakfast for Bumble.',
        ],
        now: ['Follow the arrow to the sleeping ogre.', 'Go to the square to cook breakfast.'],
        news: ['', 'Bumble is awake, full and friendly!'],
        quest: 'woods',
      },
    },
  },
];

/** Told once the last map that is built has been won. */
export const LAND_END =
  'That is the end of the Pinewood, the first of five lands. Nana the Cleric has heard about your camp and is waiting on the lawn. The next maps, in the mist beyond the Berry Path, are still being made. Until then the camp is yours to play in.';
