import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HEROES } from '../data/catalog';
import { SKILL_LEVELS, heroPower, skillRank, skillText, xpForLevel } from '../game/heroes';
import { storyWaits } from '../game/progress';
import { useKidsStore, useProgress } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { HeroPortrait } from './HeroPortrait';

const SHOW_MS = 2600;
/** Something new to read takes longer. */
const SKILL_SHOW_MS = 4200;

/** Says who levelled up, on every tab, one hero at a time. It waits while a story card is open. */
export function LevelUpBanner() {
  const insets = useSafeAreaInsets();
  const news = useKidsStore((s) => s.levelUps[0]);
  const next = useKidsStore((s) => s.nextLevelUp);
  const introSeen = useKidsStore((s) => s.introSeen);
  const playing = useKidsStore((s) => s.playing);
  const scene = useKidsStore((s) => s.scene);
  const waits = storyWaits({ ...useProgress(), introSeen, playing, scene });
  const [drop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!news || waits) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    drop.setValue(0);
    const run = Animated.spring(drop, { toValue: 1, friction: 7, tension: 70, useNativeDriver: false });
    run.start();
    const t = setTimeout(next, SKILL_LEVELS.some((n) => n === news.level) ? SKILL_SHOW_MS : SHOW_MS);
    return () => {
      run.stop();
      clearTimeout(t);
    };
  }, [news, waits, next, drop]);

  if (!news || waits) return null;
  const hero = HEROES.find((h) => h.id === news.id);
  const learned = SKILL_LEVELS.some((n) => n === news.level) ? skillText(news.id, skillRank(news.level)) : null;
  const isNew = news.level === SKILL_LEVELS[0];
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { top: insets.top + 8, opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] },
      ]}
    >
      <HeroPortrait id={news.id} size={58} selected />
      <View style={styles.copy}>
        <Text style={styles.title}>{`${hero?.name} is now hero level ${news.level}!`}</Text>
        <Text style={styles.text}>{`Hits harder and faster, and carries 1 more wood and gold. Power ${heroPower(news.id, xpForLevel(news.level))}.`}</Text>
        {learned ? <Text style={styles.skill}>{`${isNew ? 'New skill, ' : 'Better '}${learned.name}: ${learned.text}`}</Text> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 22,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
    pointerEvents: 'none',
  },
  copy: { flex: 1, gap: 1 },
  title: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.ink },
  text: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.inkSoft },
  skill: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 18, color: colors.meadowDeep },
});
