import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { FLY_MS, FLY_STEPS, flyPath } from '../game/world';

export type Fly = { id: string; kind: 'coin' | 'wood'; x0: number; y0: number; x1: number; y1: number; t0: number };

/**
 * A coin or a log on its way to the Storage Hall or a square. It runs on its own clock, because the field redraws
 * about as often as pieces are thrown, and drawn at that pace a stream of them seems to stand still or run backwards.
 */
export function FlyingPiece({ fly, world }: { fly: Fly; world: { w: number; h: number } }) {
  const [t] = useState(() => new Animated.Value(0));
  const [path] = useState(() => {
    const at = flyPath({ x: fly.x0, y: fly.y0 }, { x: fly.x1, y: fly.y1 });
    return { x: at.map((p) => (p.x / 100) * world.w), y: at.map((p) => (p.y / 100) * world.h) };
  });
  useEffect(() => {
    const run = Animated.timing(t, { toValue: 1, duration: FLY_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [t]);
  return (
    <Animated.View
      style={[
        styles.piece,
        fly.kind === 'wood' ? styles.log : styles.coin,
        {
          transform: [
            { translateX: t.interpolate({ inputRange: FLY_STEPS, outputRange: path.x }) },
            { translateY: t.interpolate({ inputRange: FLY_STEPS, outputRange: path.y }) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { pointerEvents: 'none', position: 'absolute', left: 0, top: 0, zIndex: 8, borderWidth: 1.5 },
  log: {
    width: 20,
    height: 8,
    marginLeft: -10,
    marginTop: -4,
    borderRadius: 3,
    backgroundColor: '#8B5A2B',
    borderColor: '#4A2E16',
  },
  coin: {
    width: 16,
    height: 16,
    marginLeft: -8,
    marginTop: -8,
    borderRadius: 8,
    backgroundColor: '#F2C14E',
    borderColor: '#C4922A',
  },
});
