import type { ImageSourcePropType } from 'react-native';
import type { FindCard } from '../game/chopLuck';

/** Drawn by scripts/build-find-cards.mjs. The name and the numbers are laid on by TreeFind.tsx. */
export const CARD_ART: Record<FindCard | 'back', ImageSourcePropType> = {
  back: require('../../assets/game/cards/back.webp') as ImageSourcePropType,
  troll: require('../../assets/game/cards/troll.webp') as ImageSourcePropType,
  goblin: require('../../assets/game/cards/goblin.webp') as ImageSourcePropType,
  coins: require('../../assets/game/cards/coins.webp') as ImageSourcePropType,
  treasure: require('../../assets/game/cards/treasure.webp') as ImageSourcePropType,
  leaves: require('../../assets/game/cards/leaves.webp') as ImageSourcePropType,
};
/** Height of a card for its width. */
export const CARD_TALL = 840 / 600;
export const WOOD_DIE_ART = require('../../assets/game/cards/die.webp') as ImageSourcePropType;
