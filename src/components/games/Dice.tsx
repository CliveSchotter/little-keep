import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { DICE_SHEET } from '../../data/bossArt';
import { DIE_ART } from '../../data/questArt';
import { rollSix, type Toss } from '../../game/dice';
import { rollDie } from '../../game/luck';
import { colors, fonts } from '../../theme/theme';

/** Old Quill's purple die with a number on its front. `width` is that of the picture, which is a little taller. */
export function LuckDie({ n, width }: { n: number; width: number }) {
  const height = (width * 140) / 122;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={DIE_ART} style={{ position: 'absolute', width, height }} resizeMode="contain" />
      {/* The front face of the die points down, so its middle is a little above that of the picture. */}
      <Text style={[styles.number, { fontSize: width * 0.28, lineHeight: width * 0.36, marginBottom: width * 0.1 }]}>{n}</Text>
    </View>
  );
}

/** A six-sided die: bone for the heroes, red for a boss. */
export function SixDie({ n, size, red }: { n: number; size: number; red?: boolean }) {
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image
        source={DICE_SHEET}
        style={{ position: 'absolute', left: -(n - 1) * size, top: red ? -size : 0, width: size * 6, height: size * 2 }}
        resizeMode="stretch"
      />
    </View>
  );
}

type RollProps = {
  value: number;
  sides: 6 | 20;
  size: number;
  /** How long it tumbles, and how far to the side it is thrown from. */
  ms: number;
  from: number;
  red?: boolean;
  onLand?: () => void;
};

/** A die that is thrown in from the side, tumbles, and stops on its number. Give it a new `key` for each throw. */
export function RollingDie({ value, sides, size, ms, from, red, onLand }: RollProps) {
  const [spin] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(() => (sides === 20 ? rollDie() : rollSix()));
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });

  useEffect(() => {
    const flicker = setInterval(() => setShown(sides === 20 ? rollDie() : rollSix()), 90);
    const tumble = Animated.timing(spin, { toValue: 1, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: false });
    tumble.start(({ finished }) => {
      if (!finished) return;
      clearInterval(flicker);
      setShown(value);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      land.current?.();
    });
    return () => {
      clearInterval(flicker);
      tumble.stop();
    };
  }, [ms, sides, spin, value]);

  const hop = size * 0.38;
  return (
    <Animated.View
      style={{
        transform: [
          { translateX: spin.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
          { translateY: spin.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 0.88, 1], outputRange: [0, -hop, 0, -hop * 0.43, 0, 0] }) },
          { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: [from < 0 ? '-720deg' : '720deg', '0deg'] }) },
        ],
      }}
    >
      {sides === 20 ? <LuckDie n={shown} width={size} /> : <SixDie n={shown} size={size} red={red} />}
    </Animated.View>
  );
}

/** The luck die lies still first, so what it does to the others can be seen. */
export const LUCK_MS = 700;
export const SIX_MS = 1000;
/** From the start of a throw until everything lies still and luck has had its way. */
export const TOSS_MS = 1450;

const SUM_W = 92;

type ThrowProps = {
  /** The heroes' throw, with luck, or a boss's plain dice. */
  toss?: Toss;
  plain?: number[];
  width: number;
};

/** All the dice of one throw side by side, and what they add up to. Give it a new `key` for each throw. */
export function DiceThrow({ toss, plain, width }: ThrowProps) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), SIX_MS + 150);
    return () => clearTimeout(t);
  }, []);
  const dice = toss?.dice ?? plain ?? [];
  const from = toss ? -170 : 170;
  // The luck die takes the room of one and a half, and the sum stands beside them.
  const size = Math.min(48, (width - SUM_W - 24) / (dice.length + (toss ? 1.5 : 0)) - 6);
  const total = toss ? toss.total : dice.reduce((a, b) => a + b, 0);
  return (
    <View style={styles.throw} accessible accessibilityLabel={settled ? `The dice add up to ${total}` : 'The dice are rolling'}>
      <View style={styles.row}>
        {toss ? <RollingDie value={toss.roll} sides={20} size={size * 1.35} ms={LUCK_MS} from={from} /> : null}
        {dice.map((n, i) => {
          const last = i === dice.length - 1 ? toss?.last : null;
          const lost = last === 'lost' && settled;
          return (
            <View key={i} style={[last === 'bonus' && settled && styles.bonus, lost && styles.lost]}>
              <RollingDie value={n} sides={6} size={size} ms={SIX_MS - (dice.length - 1 - i) * 60} from={from} red={!toss} />
              {lost ? <Text style={[styles.cross, { fontSize: size * 0.8, lineHeight: size }]}>✕</Text> : null}
            </View>
          );
        })}
      </View>
      <View style={[styles.sum, !settled && styles.hidden]}>
        <Text style={styles.sumText}>
          {`${toss?.plus ? `+${toss.plus} ` : ''}${toss?.double ? '×2 ' : ''}= ${total}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  number: { fontFamily: fonts.display, color: colors.white },
  throw: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bonus: { borderRadius: 14, backgroundColor: 'rgba(255, 214, 90, 0.85)' },
  lost: { opacity: 0.5, transform: [{ translateY: 12 }, { rotate: '24deg' }] },
  cross: { ...StyleSheet.absoluteFill, textAlign: 'center', color: '#C8392E', fontFamily: fonts.display },
  sum: { paddingHorizontal: 10, paddingVertical: 1, borderRadius: 16, backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.gold },
  hidden: { opacity: 0 },
  sumText: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.ink },
});
