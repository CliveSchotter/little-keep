import type { ImageSourcePropType } from 'react-native';

/** Drawn by scripts/build-art.py. */
export const QUILL_ART = require('../../assets/game/quests/quill.webp') as ImageSourcePropType;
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
