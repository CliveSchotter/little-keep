import { memo, useEffect, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Pressable, StyleSheet, Text, View } from 'react-native';
import { DRAGONFIRE } from '../game/sword';
import { colors, fonts } from '../theme/theme';

const BLADE = require('../../assets/game/story/sword.webp') as ImageSourcePropType;
/** The sword's picture is this much wider than high. */
const SHAPE = 330 / 531;

/**
 * How the keeper's sword lies on a hero 1 wide who looks right: how long it is, where its middle is, and how far it leans.
 * The dragon stone's scene ends by putting it exactly here.
 */
export const ON_HERO = { h: 0.9, x: 0.24, y: 0.24, lean: -28 };

/** The keeper's sword across the hero's back, hilt over the shoulder. Goes after the pack and before the hero, so it shows over the pack and they stand in front of it. */
export const KeeperSword = memo(function KeeperSword({ size, dir, hop = 0 }: { size: number; dir: number; hop?: number }) {
  const height = size * ON_HERO.h;
  const width = height * SHAPE;
  return (
    <Image
      source={BLADE}
      style={{
        position: 'absolute',
        left: size * (0.5 - dir * (0.5 - ON_HERO.x)) - width / 2,
        top: size * ON_HERO.y - height / 2 + hop,
        width,
        height,
        transform: [{ rotate: `${dir * ON_HERO.lean}deg` }],
      }}
      resizeMode="stretch"
    />
  );
});

const RING_MS = 650;

/** Dragonfire going out from where the hero stood. `px` is how far it reaches. It runs on its own clock, as the field redraws in steps. */
export function FireRing({ px }: { px: number }) {
  const [grow] = useState(() => new Animated.Value(0));
  const [on, setOn] = useState(true);
  useEffect(() => {
    const run = Animated.timing(grow, { toValue: 1, duration: RING_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    run.start(() => setOn(false));
    return () => run.stop();
  }, [grow]);
  if (!on) return null;
  return (
    <Animated.View
      style={[
        styles.ring,
        { width: px * 2, height: px * 2, marginLeft: -px, marginTop: -px, borderRadius: px },
        {
          opacity: grow.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.95, 0.7, 0] }),
          transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1] }) }],
        },
      ]}
    />
  );
}

const SIZE = 64;

type FireProps = {
  /** 0 to 1, how far it has come back. */
  charge: number;
  onPress: () => void;
};

/** The sword's own button, above the big one. It fills up again after each use. */
export function FireButton({ charge, onPress }: FireProps) {
  const ready = charge >= 1;
  const left = Math.ceil(((1 - charge) * DRAGONFIRE.rechargeMs) / 1000);
  return (
    <View style={styles.hold}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ready ? `${DRAGONFIRE.name}: hit every enemy near you` : `${DRAGONFIRE.name} is back in ${left} seconds`}
        onPress={onPress}
        style={({ pressed }) => [styles.btn, ready ? styles.ready : styles.wait, pressed && styles.pressed]}
      >
        {ready ? null : <View style={[styles.fill, { height: `${charge * 100}%` }]} />}
        <Text style={[styles.glyph, !ready && styles.glyphWait]}>🔥</Text>
        {ready ? null : <Text style={styles.count}>{left}</Text>}
      </Pressable>
      <Text style={styles.label} numberOfLines={1}>
        {DRAGONFIRE.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderWidth: 7,
    borderColor: '#FF9A3D',
    backgroundColor: 'rgba(255, 190, 80, 0.3)',
    pointerEvents: 'none',
  },
  hold: { position: 'absolute', right: 26, bottom: 170, width: 76, alignItems: 'center', zIndex: 12 },
  btn: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ready: { backgroundColor: '#FF9A3D', borderColor: colors.cream },
  wait: { backgroundColor: 'rgba(43, 58, 66, 0.55)', borderColor: 'rgba(255, 248, 232, 0.75)' },
  pressed: { transform: [{ scale: 0.92 }] },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255, 154, 61, 0.7)' },
  glyph: { fontSize: 28, lineHeight: 34 },
  glyphWait: { opacity: 0.45 },
  count: { position: 'absolute', fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 24, color: colors.white },
  label: {
    marginTop: 2,
    fontFamily: fonts.displaySemi,
    fontSize: 12,
    lineHeight: 15,
    color: colors.white,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowRadius: 3,
  },
});
