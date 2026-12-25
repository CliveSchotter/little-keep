import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { colors, HOLD_STILL } from '../theme/theme';

const SIZE = 128;
const KNOB = 52;
const MAX = 38;

type Props = {
  onVector: (x: number, y: number) => void;
  /** Shows a hand that drags it, for somebody who has never walked. */
  teach?: boolean;
};

export function Joystick({ onVector, teach }: Props) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const vecRef = useRef(onVector);
  vecRef.current = onVector;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // Keep the stick once a thumb is on it, whatever else the browser would like to do with the touch.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setKnob({ x: 0, y: 0 });
        },
        onPanResponderMove: (_, g) => {
          const mag = Math.hypot(g.dx, g.dy) || 1;
          const scale = Math.min(1, MAX / mag);
          const x = g.dx * scale;
          const y = g.dy * scale;
          setKnob({ x, y });
          vecRef.current(x / MAX, y / MAX);
        },
        onPanResponderRelease: () => {
          setKnob({ x: 0, y: 0 });
          vecRef.current(0, 0);
        },
        onPanResponderTerminate: () => {
          setKnob({ x: 0, y: 0 });
          vecRef.current(0, 0);
        },
      }),
    []
  );

  return (
    <View style={[styles.base, HOLD_STILL]} {...pan.panHandlers}>
      <View
        style={[
          styles.knob,
          { transform: [{ translateX: knob.x }, { translateY: knob.y }] },
        ]}
      />
      {teach && !knob.x && !knob.y ? <Hand /> : null}
    </View>
  );
}

/** Slides from the knob to the edge and starts again. */
function Hand() {
  const [slide] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(slide, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.delay(350),
        Animated.timing(slide, { toValue: 0, duration: 0, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [slide]);
  const move = (to: number) => slide.interpolate({ inputRange: [0, 1], outputRange: [0, to] });
  return <Animated.View style={[styles.hand, { transform: [{ translateX: move(-34) }, { translateY: move(-20) }] }]}><Text style={styles.handGlyph}>👆</Text></Animated.View>;
}

const styles = StyleSheet.create({
  // The fingertip starts on the middle of the knob.
  hand: { position: 'absolute', left: SIZE / 2 - 24, top: SIZE / 2 - 6, pointerEvents: 'none' },
  handGlyph: { fontSize: 42, lineHeight: 50 },
  base: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: 'rgba(43, 58, 66, 0.28)',
    borderWidth: 3,
    borderColor: 'rgba(255, 248, 232, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.gold,
    borderWidth: 3,
    borderColor: colors.goldDeep,
  },
});
