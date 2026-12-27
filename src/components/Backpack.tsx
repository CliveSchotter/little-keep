import { memo } from 'react';
import { Image, View } from 'react-native';
import { PACK_BAG, PACK_BOX, PACK_COINS, PACK_INSIDE, PACK_LOGS, packStep } from '../data/packArt';

/** On a hero 1 wide: how wide the pack is, how far it sits behind their middle, and how far down their box it ends. */
const WIDTH = 0.72;
const BEHIND = 0.25;
const BOTTOM = 0.8;
/** It leans back from the shoulders, in degrees. */
const LEAN = -7;

type Props = {
  wood: number;
  coins: number;
  /** How much of each fits. */
  max?: number;
  /** Side of the hero's box in px. */
  size: number;
  /** 1 looks right, -1 looks left. */
  dir: number;
  /** Px it hops with each step. */
  hop?: number;
};

/** What a hero carries, in a pack on their back: logs stand in it and coins heap up in its mouth. Goes before the hero, so they stand in front of it. */
export const Backpack = memo(function Backpack({ wood, coins, max, size, dir, hop = 0 }: Props) {
  if (wood <= 0 && coins <= 0) return null;
  const width = size * WIDTH;
  const height = (width * PACK_BOX.h) / PACK_BOX.w;
  const logs = packStep(wood, PACK_LOGS.length, max);
  const heap = packStep(coins, PACK_COINS.length, max);
  const layers = [PACK_INSIDE, ...(logs ? [PACK_LOGS[logs - 1]] : []), ...(heap ? [PACK_COINS[heap - 1]] : []), PACK_BAG];
  return (
    <View
      style={{
        pointerEvents: 'none',
        position: 'absolute',
        left: size * (0.5 - dir * BEHIND) - width / 2,
        top: size * BOTTOM - height + hop,
        width,
        height,
        transform: [{ scaleX: dir }, { rotate: `${LEAN}deg` }],
      }}
    >
      {layers.map((art, i) => (
        <Image key={i} source={art} style={{ position: 'absolute', width, height }} resizeMode="stretch" />
      ))}
    </View>
  );
});
