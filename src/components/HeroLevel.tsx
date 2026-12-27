import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { HeroId } from '../data/types';
import { swordDoublesPack, swordText } from '../game/sword';
import { carryMax } from '../game/world';
import { levelOf, levelProgress, nextSkill, skillRank, skillText } from '../game/heroes';
import { jobText } from '../game/helpers';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';

function XpBar({ have, need, height }: { have: number; need: number; height: number }) {
  const pct = need ? Math.min(100, (have / need) * 100) : 100;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View style={[styles.fill, { width: `${pct}%` }]} />
    </View>
  );
}

/** Level and experience in one small tag, for the bottom of a portrait. */
export function HeroLevelTag({ id }: { id: HeroId }) {
  const xp = useKidsStore((s) => s.heroXp[id]);
  const { level, have, need } = levelProgress(xp);
  return (
    <View style={styles.tag}>
      <Text style={styles.tagText}>{level}</Text>
      <View style={styles.tagBar}>
        <XpBar have={have} need={need} height={5} />
      </View>
    </View>
  );
}

/** Level, experience, the skill a hero has and the one that comes next. */
export function HeroGrowth({ id }: { id: HeroId }) {
  const xp = useKidsStore((s) => s.heroXp[id]);
  const { level, have, need } = levelProgress(xp);
  const rank = skillRank(level);
  const has = rank ? skillText(id, rank) : null;
  const next = nextSkill(id, level);
  const sword = useKidsStore((s) => s.hasSword && s.avatar === id);
  const pack = carryMax(level, swordDoublesPack(sword));
  return (
    <View style={styles.growth}>
      <View style={styles.line}>
        <Text style={styles.level}>{`Hero level ${level}`}</Text>
        <Text style={styles.count}>{need ? `${have} / ${need} XP` : 'Top level'}</Text>
      </View>
      <XpBar have={have} need={need} height={10} />
      <Text style={styles.job}>{`Job in camp: ${jobText(id, level)}`}</Text>
      <Text style={styles.job}>{`Backpack: ${pack} wood and ${pack} gold. One more of each with every hero level.`}</Text>
      {sword ? <Text style={styles.skill}>{`⚔️ Keeper's Sword, ${swordText().name}: ${swordText().text}`}</Text> : null}
      {has ? <Text style={styles.skill}>{`${has.name}: ${has.text}`}</Text> : null}
      {next ? (
        <Text style={styles.next}>
          {has ? `At level ${next.level}: ${next.text}` : `Learns ${next.name} at level ${next.level}. ${next.text}`}
        </Text>
      ) : null}
    </View>
  );
}

const BURST_MS = 1300;

/** A gold ring and a word over the hero on the field, the moment they level up. */
export function LevelUpBurst({ id, size }: { id: HeroId; size: number }) {
  const level = useKidsStore((s) => levelOf(s.heroXp[id]));
  const seen = useRef({ id, level });
  const [on, setOn] = useState(false);
  const [grow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Swapping to a stronger friend, or loading a save, is not a level up.
    const up = seen.current.id === id && level === seen.current.level + 1;
    seen.current = { id, level };
    if (!up) return;
    setOn(true);
    grow.setValue(0);
    const run = Animated.timing(grow, { toValue: 1, duration: BURST_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    run.start(() => setOn(false));
    return () => run.stop();
  }, [grow, id, level]);

  if (!on) return null;
  const opacity = grow.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] });
  return (
    <View style={[styles.burst, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.ring,
          { width: size, height: size, borderRadius: size / 2, opacity, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2] }) }] },
        ]}
      />
      <Animated.Text
        style={[styles.word, { opacity, transform: [{ translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) }] }]}
      >
        Level up!
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', backgroundColor: 'rgba(43, 58, 66, 0.22)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.goldDeep },
  tag: {
    position: 'absolute',
    bottom: -9,
    left: 1,
    right: 1,
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
    pointerEvents: 'none',
  },
  tagText: { fontFamily: fonts.displaySemi, fontSize: 11, lineHeight: 13, color: colors.ink },
  tagBar: { flex: 1 },
  growth: { gap: 5, marginTop: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  level: { fontFamily: fonts.displaySemi, fontSize: 17, color: colors.ink },
  count: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  job: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 19, color: colors.ink },
  skill: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: colors.meadowDeep },
  next: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  burst: { position: 'absolute', left: 0, top: 0, alignItems: 'center', zIndex: 9, pointerEvents: 'none' },
  ring: { position: 'absolute', borderWidth: 5, borderColor: colors.gold, backgroundColor: 'rgba(242, 193, 78, 0.25)' },
  word: {
    position: 'absolute',
    top: -30,
    width: 110,
    textAlign: 'center',
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    backgroundColor: colors.gold,
    borderRadius: 12,
    overflow: 'hidden',
  },
});
