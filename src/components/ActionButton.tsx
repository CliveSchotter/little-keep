import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { colors, fonts } from '../theme/theme';

const SIZE = 92;

type Props = {
  glyph: string;
  label: string;
  /** There is something here to act on. */
  lit: boolean;
  /** 0 to 1, how full each pile on the hero's back is. */
  wood: number;
  coins: number;
  onPress: () => void;
};

/** The big button. It glows and names what it will do near anything usable, and goes quiet otherwise. */
export function ActionButton({ glyph, label, lit, wood, coins, onPress }: Props) {
  const pulse = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!lit) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: false }));
    pulse.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [lit, pulse]);

  const touchedAt = useRef(0);
  /**
   * While one thumb holds the joystick, a tap with the other never becomes a press: the joystick owns the gesture.
   * So a second finger acts as it lands. A lone finger, a mouse and a screen reader use the normal press.
   */
  const onSecondFinger = (e: GestureResponderEvent) => {
    if (e.nativeEvent.touches.length < 2) return;
    touchedAt.current = Date.now();
    onPress();
  };

  // A little bounce each time it changes to another job.
  useEffect(() => {
    if (!lit) return;
    pop.setValue(0.82);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: false }).start();
  }, [label, lit, pop]);

  return (
    <View style={styles.hold}>
      {lit ? (
        <Animated.View
          style={[
            styles.halo,
            {
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.38] }) }],
            },
          ]}
        />
      ) : null}
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onTouchStart={onSecondFinger}
          onPress={() => {
            if (Date.now() - touchedAt.current > 700) onPress();
          }}
          style={({ pressed }) => [styles.btn, lit ? styles.lit : styles.dim, pressed && styles.pressed]}
        >
          <Text style={[styles.glyph, !lit && styles.glyphDim]}>{glyph}</Text>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      </Animated.View>
      {([['wood', wood], ['coins', coins]] as const).map(([kind, load]) =>
        load > 0 ? (
          <View key={kind} style={styles.load}>
            <View style={[styles.loadFill, kind === 'wood' && styles.loadWood, { width: `${Math.min(1, load) * 100}%` }, load >= 1 && styles.loadFull]} />
          </View>
        ) : null
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hold: { position: 'absolute', right: 16, bottom: 28, width: SIZE, alignItems: 'center', zIndex: 12 },
  halo: { position: 'absolute', top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: colors.gold, pointerEvents: 'none' },
  btn: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  lit: { backgroundColor: colors.gold, borderColor: colors.cream },
  dim: { backgroundColor: 'rgba(255, 248, 232, 0.55)', borderColor: 'rgba(255, 248, 232, 0.75)' },
  pressed: { transform: [{ scale: 0.92 }] },
  glyph: { fontSize: 32, lineHeight: 40 },
  glyphDim: { opacity: 0.55 },
  label: { fontFamily: fonts.displaySemi, fontSize: 15, lineHeight: 18, color: colors.ink },
  load: {
    marginTop: 4,
    width: 72,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(43, 58, 66, 0.45)',
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  loadFill: { height: 8, borderRadius: 4, backgroundColor: colors.gold },
  loadWood: { backgroundColor: '#B9793F' },
  loadFull: { backgroundColor: colors.coral },
});
