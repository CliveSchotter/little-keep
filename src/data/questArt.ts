import type { ImageSourcePropType } from 'react-native';

/** Old Quill, drawn by scripts/build-quill.py: sheets of eight frames across. The camp has two rows of music, then two of a tale; the face has the tale. */
export const QUILL_CAMP = { source: require('../../assets/game/quests/quill.webp') as ImageSourcePropType, w: 280, h: 312, rows: 4 };
export const QUILL_FACE = { source: require('../../assets/game/quests/quill-face.webp') as ImageSourcePropType, w: 400, h: 340, rows: 2 };
/** One still of the face, for the goal strip. */
export const QUILL_ART = require('../../assets/game/quests/quill-still.webp') as ImageSourcePropType;
export const QUILL_COLS = 8;
/** Frames in each act, and how long it takes. */
export const QUILL_FRAMES = 16;
export const MUSIC_MS = 2600;
export const TALE_MS = 3600;

/** The cell of the camp or face sheet to show `elapsed` ms into an act that starts at row `row`. */
export function quillCell(row: number, elapsed: number, ms: number): number {
  const turn = Math.max(0, elapsed) / ms;
  return row * QUILL_COLS + (Math.floor((turn - Math.floor(turn)) * QUILL_FRAMES) % QUILL_FRAMES);
}

/** The baker beside the bakery, drawn by scripts/build-baker.py: one act of the same frames. `w` and `h` are a cell, `wide` how much of it she fills, and `feet` how far down it she stands. */
export const BAKER_ART = { source: require('../../assets/game/town/baker.webp') as ImageSourcePropType, w: 205, h: 260, rows: 2, wide: 0.92, feet: 0.99 };
export const BAKER_MS = 3200;

/** Drawn by scripts/build-art.py. */
export const DIE_ART = require('../../assets/game/quests/die.webp') as ImageSourcePropType;

export const GEM_ART: ImageSourcePropType[] = [
  require('../../assets/game/quests/ruby.webp'),
  require('../../assets/game/quests/sapphire.webp'),
  require('../../assets/game/quests/emerald.webp'),
  require('../../assets/game/quests/topaz.webp'),
  require('../../assets/game/quests/amethyst.webp'),
  require('../../assets/game/quests/pearl.webp'),
];
export const GEM_NAMES = ['ruby', 'sapphire', 'emerald', 'topaz', 'amethyst', 'pearl'];
export const GATE_ART = {
  shut: require('../../assets/game/quests/gate.webp') as ImageSourcePropType,
  open: require('../../assets/game/quests/gate-open.webp') as ImageSourcePropType,
};

export const STRAW_MAN_ART = require('../../assets/game/quests/straw-man.webp') as ImageSourcePropType;
export const CARROT_ART = require('../../assets/game/quests/carrot.webp') as ImageSourcePropType;
export const MOUND_ART = require('../../assets/game/quests/mound.webp') as ImageSourcePropType;

export const DRAGON_BLOCK_ART = require('../../assets/game/quests/dragon-block.webp') as ImageSourcePropType;
/** By width and height in squares. */
export const ROCK_ART: Record<string, ImageSourcePropType> = {
  '2x1': require('../../assets/game/quests/rock-2x1.webp'),
  '3x1': require('../../assets/game/quests/rock-3x1.webp'),
  '1x2': require('../../assets/game/quests/rock-1x2.webp'),
  '1x3': require('../../assets/game/quests/rock-1x3.webp'),
};
