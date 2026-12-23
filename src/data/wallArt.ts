import type { ImageSourcePropType } from 'react-native';
import boxes from '../../assets/game/walls/boxes.json';
import type { WallLook } from '../game/walls';

/** Size on the screen in px, and how far down the picture the wall's line runs. */
type Box = { w: number; h: number; line: number };
type Looks = Record<WallLook, ImageSourcePropType>;
export type WallArt = {
  /** The piece that repeats along the north and south sides. */
  flat: Looks;
  /** The piece that repeats down the west and east sides, centred on the wall's line. */
  tall: Looks;
  /** Closes a gate, by how far it is open: shut, half and open. Broken, it is the same for all three. */
  door: Record<WallLook, ImageSourcePropType[]>;
  /** Stands on both sides of a gate. */
  gate: ImageSourcePropType;
  boxes: Record<'flat' | 'tall' | 'gate' | 'door', Box>;
};

/** One set for each wall rank, drawn by scripts/build-walls.py. */
const WALLS: WallArt[] = [
  {
    flat: {
      ok: require('../../assets/game/walls/palisade-flat-ok.webp'),
      hurt: require('../../assets/game/walls/palisade-flat-hurt.webp'),
      down: require('../../assets/game/walls/palisade-flat-down.webp'),
    },
    tall: {
      ok: require('../../assets/game/walls/palisade-tall-ok.webp'),
      hurt: require('../../assets/game/walls/palisade-tall-hurt.webp'),
      down: require('../../assets/game/walls/palisade-tall-down.webp'),
    },
    door: {
      ok: [
        require('../../assets/game/walls/palisade-door-shut-ok.webp'),
        require('../../assets/game/walls/palisade-door-half-ok.webp'),
        require('../../assets/game/walls/palisade-door-open-ok.webp'),
      ],
      hurt: [
        require('../../assets/game/walls/palisade-door-shut-hurt.webp'),
        require('../../assets/game/walls/palisade-door-half-hurt.webp'),
        require('../../assets/game/walls/palisade-door-open-hurt.webp'),
      ],
      down: [require('../../assets/game/walls/palisade-door-down.webp')],
    },
    gate: require('../../assets/game/walls/palisade-gate.webp'),
    boxes: boxes.palisade,
  },
  {
    flat: {
      ok: require('../../assets/game/walls/knight-flat-ok.webp'),
      hurt: require('../../assets/game/walls/knight-flat-hurt.webp'),
      down: require('../../assets/game/walls/knight-flat-down.webp'),
    },
    tall: {
      ok: require('../../assets/game/walls/knight-tall-ok.webp'),
      hurt: require('../../assets/game/walls/knight-tall-hurt.webp'),
      down: require('../../assets/game/walls/knight-tall-down.webp'),
    },
    door: {
      ok: [
        require('../../assets/game/walls/knight-door-shut-ok.webp'),
        require('../../assets/game/walls/knight-door-half-ok.webp'),
        require('../../assets/game/walls/knight-door-open-ok.webp'),
      ],
      hurt: [
        require('../../assets/game/walls/knight-door-shut-hurt.webp'),
        require('../../assets/game/walls/knight-door-half-hurt.webp'),
        require('../../assets/game/walls/knight-door-open-hurt.webp'),
      ],
      down: [require('../../assets/game/walls/knight-door-down.webp')],
    },
    gate: require('../../assets/game/walls/knight-gate.webp'),
    boxes: boxes.knight,
  },
  {
    flat: {
      ok: require('../../assets/game/walls/ironthorn-flat-ok.webp'),
      hurt: require('../../assets/game/walls/ironthorn-flat-hurt.webp'),
      down: require('../../assets/game/walls/ironthorn-flat-down.webp'),
    },
    tall: {
      ok: require('../../assets/game/walls/ironthorn-tall-ok.webp'),
      hurt: require('../../assets/game/walls/ironthorn-tall-hurt.webp'),
      down: require('../../assets/game/walls/ironthorn-tall-down.webp'),
    },
    door: {
      ok: [
        require('../../assets/game/walls/ironthorn-door-shut-ok.webp'),
        require('../../assets/game/walls/ironthorn-door-half-ok.webp'),
        require('../../assets/game/walls/ironthorn-door-open-ok.webp'),
      ],
      hurt: [
        require('../../assets/game/walls/ironthorn-door-shut-hurt.webp'),
        require('../../assets/game/walls/ironthorn-door-half-hurt.webp'),
        require('../../assets/game/walls/ironthorn-door-open-hurt.webp'),
      ],
      down: [require('../../assets/game/walls/ironthorn-door-down.webp')],
    },
    gate: require('../../assets/game/walls/ironthorn-gate.webp'),
    boxes: boxes.ironthorn,
  },
  {
    flat: {
      ok: require('../../assets/game/walls/rune-flat-ok.webp'),
      hurt: require('../../assets/game/walls/rune-flat-hurt.webp'),
      down: require('../../assets/game/walls/rune-flat-down.webp'),
    },
    tall: {
      ok: require('../../assets/game/walls/rune-tall-ok.webp'),
      hurt: require('../../assets/game/walls/rune-tall-hurt.webp'),
      down: require('../../assets/game/walls/rune-tall-down.webp'),
    },
    door: {
      ok: [
        require('../../assets/game/walls/rune-door-shut-ok.webp'),
        require('../../assets/game/walls/rune-door-half-ok.webp'),
        require('../../assets/game/walls/rune-door-open-ok.webp'),
      ],
      hurt: [
        require('../../assets/game/walls/rune-door-shut-hurt.webp'),
        require('../../assets/game/walls/rune-door-half-hurt.webp'),
        require('../../assets/game/walls/rune-door-open-hurt.webp'),
      ],
      down: [require('../../assets/game/walls/rune-door-down.webp')],
    },
    gate: require('../../assets/game/walls/rune-gate.webp'),
    boxes: boxes.rune,
  },
];

export const wallArt = (rank: number) => WALLS[Math.max(1, Math.min(WALLS.length, rank)) - 1];
