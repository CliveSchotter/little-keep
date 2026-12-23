import { memo, useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { wallArt } from '../data/wallArt';
import type { WallLook } from '../game/walls';

/** From shut to half open, and from there to open. */
const SWING_MS = 90;
const WIDE_OPEN = 2;

type Props = {
  /** Its west end and the wall's line, in px. */
  x: number;
  y: number;
  w: number;
  /** The doors to the mine yards are lower than the camp's gate. */
  size: number;
  rank: number;
  look: WallLook;
  open: boolean;
};

/** The gate in an opening of the wall. The pictures for each rank come from `wallArt`. */
export const Gate = memo(function Gate({ x, y, w, size, rank, look, open }: Props) {
  const { door, boxes } = wallArt(rank);
  const [step, setStep] = useState(open ? WIDE_OPEN : 0);
  const goal = open ? WIDE_OPEN : 0;

  useEffect(() => {
    if (step === goal) return;
    const t = setTimeout(() => setStep(step + Math.sign(goal - step)), SWING_MS);
    return () => clearTimeout(t);
  }, [step, goal]);

  const pictures = door[look];
  const shown = Math.min(step, pictures.length - 1);
  const h = boxes.door.h * size;
  // Wide open it lies under the hero, who walks over it, and under the name of the Storage Hall.
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y - boxes.door.line * size, width: w, height: h, zIndex: step === WIDE_OPEN ? 0 : 3 }}>
      {/* All of them are there from the start, or the gate would blink while the next one loads. */}
      {pictures.map((art, i) => (
        <Image key={i} source={art} style={{ position: 'absolute', width: w, height: h, opacity: i === shown ? 1 : 0 }} resizeMode="stretch" />
      ))}
    </View>
  );
});
