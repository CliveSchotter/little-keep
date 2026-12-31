import { Image, type ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { HERO_ART } from '../../data/heroArt';
import type { MiniGame } from '../../data/miniGames';
import { GATE_ART } from '../../data/questArt';
import { RUN_ART } from '../../data/runArt';
import { SCALE_ART } from '../../data/storyArt';
import type { HeroId } from '../../data/types';
import { sayGot, shareOf, type Got } from '../../game/tries';
import { colors, fonts } from '../../theme/theme';

/** What the end of the bar looks like, and what is counted along it. */
const GOAL: Partial<Record<MiniGame['kind'], { art?: ImageSourcePropType; icon?: string; unit: string }>> = {
  run: { art: RUN_ART.cabin.source, unit: 'of the road' },
  jewels: { art: GATE_ART.open, unit: 'locks' },
  thieves: { icon: '🌅', unit: 'seconds' },
  boss: { icon: '😴', unit: 'of his grumps' },
  tiptoe: { art: SCALE_ART, unit: 'steps' },
};

type Props = { kind: MiniGame['kind']; who: HeroId; got: Got; /** The best share so far, with this try. */ best: number };

/** One bar from the start to the goal, with how far this try got and a star at the best one. */
export function HowClose({ kind, who, got, best }: Props) {
  const goal = GOAL[kind];
  if (!goal) return null;
  const share = shareOf(got);
  const say = (n: number) => sayGot(n, got);
  const bestN = Math.round(best * got.of);
  const goalPicture = (size: number) =>
    goal.art ? <Image source={goal.art} style={{ width: size, height: size }} resizeMode="contain" /> : <Text style={{ fontSize: size * 0.8, lineHeight: size }}>{goal.icon}</Text>;
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`This try: ${say(got.n)} ${goal.unit}. Best: ${say(bestN)}. Goal: ${say(got.of)}.`}
    >
      <View style={styles.row}>
        <View style={styles.bar}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${share * 100}%` }]} />
          </View>
          <Text style={[styles.star, { left: `${best * 100}%` }]}>⭐</Text>
          <Image source={HERO_ART[who]} style={[styles.hero, { left: `${share * 100}%` }]} resizeMode="contain" />
        </View>
        {goalPicture(44)}
      </View>
      <View style={styles.counts}>
        <Count picture={<Image source={HERO_ART[who]} style={styles.small} resizeMode="contain" />} n={say(got.n)} word="This try" />
        <Count picture={<Text style={styles.icon}>⭐</Text>} n={say(bestN)} word="Best" />
        <Count picture={goalPicture(26)} n={say(got.of)} word="Goal" />
      </View>
    </View>
  );
}

function Count({ picture, n, word }: { picture: React.ReactNode; n: string; word: string }) {
  return (
    <View style={styles.count}>
      <View style={styles.pair}>
        {picture}
        <Text style={styles.n}>{n}</Text>
      </View>
      <Text style={styles.word}>{word}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(242, 193, 78, 0.25)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  // Room for the hero above the bar and the star below it, so both show when they are at the same spot.
  bar: { flex: 1, height: 74, marginLeft: 16, justifyContent: 'center' },
  track: { height: 16, borderRadius: 8, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.goldDeep, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.meadow },
  hero: { position: 'absolute', top: -4, width: 36, height: 36, marginLeft: -18 },
  star: { position: 'absolute', top: 46, width: 28, marginLeft: -14, textAlign: 'center', fontSize: 20, lineHeight: 25 },
  counts: { flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center' },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30 },
  small: { width: 26, height: 26 },
  icon: { fontSize: 19, lineHeight: 25 },
  n: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: colors.ink },
  word: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 18, color: colors.inkSoft },
});
