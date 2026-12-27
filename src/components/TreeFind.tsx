import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { MONSTER_FACE } from '../data/actorArt';
import { PACK_COINS } from '../data/packArt';
import { FIND_COINS, WOOD_DIE, creatureOf, findSays, type Find } from '../game/chopLuck';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';

const ROLL_MS = 1300;
const FLICKER_MS = 110;
const DIE = 92;

/** The picture on one side of the wood die. The coins are drawn small on their canvas, so they are blown up. */
function SideArt({ find, map, size }: { find: Find; map: number; size: number }) {
  if (find === 'nothing') return <Text style={{ fontSize: size * 0.72, lineHeight: size }}>🍃</Text>;
  if (find === 'creature') return <Image source={MONSTER_FACE[creatureOf(map)]} style={{ width: size, height: size }} resizeMode="contain" />;
  const big = find === 'treasure';
  return (
    <Image
      source={PACK_COINS[big ? 3 : 1]}
      style={{ width: size, height: size, transform: [{ scale: big ? 1.75 : 2.1 }] }}
      resizeMode="contain"
    />
  );
}

const NAME: Record<Exclude<Find, 'creature'>, string> = { nothing: 'Leaves', coins: `${FIND_COINS.coins} coins`, treasure: `${FIND_COINS.treasure} coins` };
const nameOf = (find: Find, map: number) => (find !== 'creature' ? NAME[find] : creatureOf(map) === 'goblin' ? 'Goblin' : 'Troll');

type Props = { /** The side that will land up. */ side: number; map: number; onDone: () => void };

/** A fallen tree that hides something: what it can be, the player's roll, and what it was. */
export function TreeFind({ side, map, onDone }: Props) {
  const [stage, setStage] = useState<'ask' | 'roll' | 'found'>('ask');
  const [up, setUp] = useState(0);
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (stage !== 'roll') return;
    const flicker = setInterval(() => setUp((n) => (n + 1) % WOOD_DIE.length), FLICKER_MS);
    const tumble = Animated.timing(spin, { toValue: 1, duration: ROLL_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    tumble.start(({ finished }) => {
      if (!finished) return;
      clearInterval(flicker);
      setUp(side);
      setStage('found');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    });
    return () => {
      clearInterval(flicker);
      tumble.stop();
    };
  }, [stage, side, spin]);

  const found = stage === 'found';
  const says = findSays(WOOD_DIE[side], map);
  return (
    <View style={styles.shade}>
      <View style={styles.card} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{found ? says.title : 'Something is in this tree!'}</Text>
        <Text style={styles.text}>{found ? says.text : stage === 'roll' ? 'The die is rolling...' : 'Roll the die to see what falls out.'}</Text>
        <View style={styles.table}>
          <Animated.View
            style={[
              styles.die,
              found && styles.dieFound,
              {
                transform: [
                  { translateY: spin.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 0.88, 1], outputRange: [0, -30, 0, -14, 0, 0] }) },
                  { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] }) },
                ],
              },
            ]}
          >
            {stage === 'ask' ? <Text style={styles.ask}>?</Text> : <SideArt find={WOOD_DIE[up]} map={map} size={DIE - 28} />}
          </Animated.View>
        </View>
        <Text style={styles.legend}>The six sides of the die:</Text>
        <View style={styles.sides}>
          {WOOD_DIE.map((find, i) => (
            <View key={i} style={[styles.side, found && (i === side ? styles.sideFound : styles.sideOut)]}>
              <View style={styles.sideArt}>
                <SideArt find={find} map={map} size={34} />
              </View>
              <Text style={styles.sideName} numberOfLines={1}>
                {nameOf(find, map)}
              </Text>
            </View>
          ))}
        </View>
        <BigButton
          label={found ? says.go : 'Roll!'}
          tone={found ? 'green' : 'gold'}
          disabled={stage === 'roll'}
          onPress={() => (found ? onDone() : setStage('roll'))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the thumbs, so a press meant for the big button doesn't roll the die unseen.
  shade: { ...StyleSheet.absoluteFill, zIndex: 45, alignItems: 'center', paddingTop: 84, paddingHorizontal: 12, backgroundColor: 'rgba(20, 34, 40, 0.45)' },
  card: { width: '100%', maxWidth: 420, gap: 8, padding: 14, borderRadius: 26, borderWidth: 4, borderColor: colors.gold, backgroundColor: colors.cream },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 30, textAlign: 'center', color: colors.ink },
  text: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 21, textAlign: 'center', color: colors.ink },
  table: { height: DIE + 36, alignItems: 'center', justifyContent: 'flex-end' },
  die: {
    width: DIE,
    height: DIE,
    borderRadius: 20,
    borderWidth: 4,
    borderColor: '#8A5A2B',
    backgroundColor: '#FFFDF6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dieFound: { borderColor: colors.gold },
  ask: { fontFamily: fonts.display, fontSize: 52, lineHeight: 62, color: '#8A5A2B' },
  legend: { fontFamily: fonts.bodyBold, fontSize: 14, textAlign: 'center', color: colors.inkSoft },
  sides: { flexDirection: 'row', gap: 4 },
  side: { flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 12, borderWidth: 2, borderColor: colors.border, backgroundColor: '#FFFDF6' },
  sideFound: { borderColor: colors.goldDeep, backgroundColor: 'rgba(242, 193, 78, 0.45)' },
  sideOut: { opacity: 0.4 },
  sideArt: { height: 36, justifyContent: 'center', overflow: 'hidden' },
  sideName: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 16, color: colors.ink },
});
