import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { DIE_ART } from '../../data/questArt';
import { rollDie, type Luck } from '../../game/luck';
import { colors, fonts } from '../../theme/theme';
import { BigButton } from '../BigButton';

/** Quill's clips start with this much lute and a little more, see LEAD_DIE in scripts/build-quill-voice.py. */
const ROLL_MS = 1100;
const TITLE: Record<Luck, string> = { twist: 'A twist!', help: 'A good roll!', great: 'A great roll!' };

type Props = { roll: number; says: string; luck: Luck; onStart: () => void };

/** Old Quill's die tumbles, stops on the roll, and says what that does. */
export function DieRoll({ roll, says, luck, onStart }: Props) {
  const [spin] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(rollDie);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const flicker = setInterval(() => setShown(rollDie()), 90);
    const tumble = Animated.timing(spin, { toValue: 1, duration: ROLL_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    tumble.start(({ finished }) => {
      if (!finished) return;
      clearInterval(flicker);
      setShown(roll);
      setDone(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    });
    return () => {
      clearInterval(flicker);
      tumble.stop();
    };
  }, [roll, spin]);

  return (
    <View style={styles.wrap}>
      <View style={styles.table} accessible accessibilityLabel={done ? `You rolled ${roll}` : 'The die is rolling'}>
        <Animated.View
          style={[
            styles.die,
            {
              transform: [
                { translateX: spin.interpolate({ inputRange: [0, 1], outputRange: [-130, 0] }) },
                { translateY: spin.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 0.88, 1], outputRange: [0, -46, 0, -20, 0, 0] }) },
                { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-720deg', '0deg'] }) },
              ],
            },
          ]}
        >
          <Animated.Image source={DIE_ART} style={styles.art} resizeMode="contain" />
          <Text style={styles.number}>{shown}</Text>
        </Animated.View>
      </View>
      <Text style={styles.title}>{done ? TITLE[luck] : 'The die rolls...'}</Text>
      <Text style={styles.says}>{done ? says : ' '}</Text>
      <BigButton label="Start" tone="green" disabled={!done} onPress={onStart} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  table: { height: 170, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  die: { width: 122, height: 140, alignItems: 'center', justifyContent: 'center' },
  art: { position: 'absolute', width: 122, height: 140 },
  // The front face of the die points down, so its middle is a little above that of the picture.
  number: { marginBottom: 12, fontFamily: fonts.display, fontSize: 34, color: colors.white },
  title: { fontFamily: fonts.display, fontSize: 28, textAlign: 'center', color: colors.ink },
  says: { minHeight: 46, fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center', color: colors.ink },
});
