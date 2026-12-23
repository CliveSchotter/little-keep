import type { ImageSourcePropType } from 'react-native';
import type { WallLook } from '../game/walls';

type Looks = Record<WallLook, ImageSourcePropType>;
export type WallArt = {
  /** The piece that repeats along the north and south sides. `line` is how far down it the wall's line runs. Sizes are in px on the screen. */
  flat: Looks & { w: number; h: number; line: number };
  /** The piece that repeats down the west and east sides, centred on the wall's line. */
  tall: Looks & { w: number; h: number };
  /** Stands on both sides of the gate. `line` is how far down it the wall's line runs. */
  gate: { art: ImageSourcePropType; w: number; h: number; line: number };
};

const FLAT = { w: 64, h: 32, line: 24 };
const TALL = { w: 24, h: 72 };
const GATE = { w: 15, h: 38, line: 32 };

/** One set for each wall rank. Each can have its own sizes. For now these are the fence, from scripts/build-fence-tiles.py. */
const WALLS: WallArt[] = [
  {
    flat: {
      ...FLAT,
      ok: require('../../assets/game/walls/wood-h-ok.webp'),
      hurt: require('../../assets/game/walls/wood-h-hurt.webp'),
      down: require('../../assets/game/walls/wood-h-down.webp'),
    },
    tall: {
      ...TALL,
      ok: require('../../assets/game/walls/wood-v-ok.webp'),
      hurt: require('../../assets/game/walls/wood-v-hurt.webp'),
      down: require('../../assets/game/walls/wood-v-down.webp'),
    },
    gate: { ...GATE, art: require('../../assets/game/fence-post-wood.png') },
  },
  {
    flat: {
      ...FLAT,
      ok: require('../../assets/game/walls/stone-h-ok.webp'),
      hurt: require('../../assets/game/walls/stone-h-hurt.webp'),
      down: require('../../assets/game/walls/stone-h-down.webp'),
    },
    tall: {
      ...TALL,
      ok: require('../../assets/game/walls/stone-v-ok.webp'),
      hurt: require('../../assets/game/walls/stone-v-hurt.webp'),
      down: require('../../assets/game/walls/stone-v-down.webp'),
    },
    gate: { ...GATE, art: require('../../assets/game/fence-post-stone.png') },
  },
  {
    flat: {
      ...FLAT,
      ok: require('../../assets/game/walls/brick-h-ok.webp'),
      hurt: require('../../assets/game/walls/brick-h-hurt.webp'),
      down: require('../../assets/game/walls/brick-h-down.webp'),
    },
    tall: {
      ...TALL,
      ok: require('../../assets/game/walls/brick-v-ok.webp'),
      hurt: require('../../assets/game/walls/brick-v-hurt.webp'),
      down: require('../../assets/game/walls/brick-v-down.webp'),
    },
    gate: { ...GATE, art: require('../../assets/game/fence-post-brick.png') },
  },
  {
    flat: {
      ...FLAT,
      ok: require('../../assets/game/walls/cement-h-ok.webp'),
      hurt: require('../../assets/game/walls/cement-h-hurt.webp'),
      down: require('../../assets/game/walls/cement-h-down.webp'),
    },
    tall: {
      ...TALL,
      ok: require('../../assets/game/walls/cement-v-ok.webp'),
      hurt: require('../../assets/game/walls/cement-v-hurt.webp'),
      down: require('../../assets/game/walls/cement-v-down.webp'),
    },
    gate: { ...GATE, art: require('../../assets/game/fence-post-cement.png') },
  },
];

export const wallArt = (rank: number) => WALLS[Math.max(1, Math.min(WALLS.length, rank)) - 1];
