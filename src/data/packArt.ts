import type { ImageSourcePropType } from 'react-native';
import { CARRY_MAX } from '../game/world';

/** The layers of the pack, drawn by scripts/build-backpack.mjs on one canvas, for a hero who looks right. */
export const PACK_BOX = { w: 240, h: 280 };
export const PACK_INSIDE = require('../../assets/game/backpack/inside.png') as ImageSourcePropType;
export const PACK_BAG = require('../../assets/game/backpack/bag.png') as ImageSourcePropType;
/** From a log or a coin or two to a full load. */
export const PACK_LOGS: ImageSourcePropType[] = [
  require('../../assets/game/backpack/logs-1.png'),
  require('../../assets/game/backpack/logs-2.png'),
  require('../../assets/game/backpack/logs-3.png'),
  require('../../assets/game/backpack/logs-4.png'),
  require('../../assets/game/backpack/logs-5.png'),
];
export const PACK_COINS: ImageSourcePropType[] = [
  require('../../assets/game/backpack/coins-1.png'),
  require('../../assets/game/backpack/coins-2.png'),
  require('../../assets/game/backpack/coins-3.png'),
  require('../../assets/game/backpack/coins-4.png'),
];

/** Which of `steps` pictures shows `n` carried: 0 for none, and the last one only when there is no room left. */
export function packStep(n: number, steps: number, max = CARRY_MAX): number {
  if (n <= 0) return 0;
  return n >= max ? steps : Math.min(steps - 1, 1 + Math.floor((n * (steps - 1)) / max));
}
