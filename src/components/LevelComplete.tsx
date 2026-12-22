import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LEVELS } from '../data/campaign';
import { levelGoals, levelsCleared } from '../game/progress';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';
import { GoalLine } from './GoalLine';
import { HeroPortrait } from './HeroPortrait';

/** Leaves a moment to see the tower or friend that finished the level. */
const SHOW_AFTER_MS = 900;

/** Covers every tab when a level ends: what you did, and what the next level asks for. */
export function LevelComplete() {
  const started = useKidsStore((s) => s.started);
  const questsDone = useKidsStore((s) => s.questsDone);
  const recruited = useKidsStore((s) => s.recruited);
  const buildingLevels = useKidsStore((s) => s.buildingLevels);
  const seen = useKidsStore((s) => s.levelsSeen);
  const seeLevels = useKidsStore((s) => s.seeLevels);
  const snap = { questsDone, recruited, buildingLevels };
  const cleared = levelsCleared(snap);
  const due = started && cleared > seen;
  const [open, setOpen] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => {
      setOpen(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: false }).start();
    }, SHOW_AFTER_MS);
    return () => {
      clearTimeout(t);
      setOpen(false);
    };
  }, [due, pop]);

  if (!due || !open) return null;

  // One step can finish several levels, because a later one may ask for something you already have.
  const finished = LEVELS.slice(seen, cleared);
  const next = LEVELS[cleared];
  const first = finished[0].n;
  const last = finished[finished.length - 1].n;

  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Animated.View
        style={[styles.card, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}
      >
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.star}>⭐</Text>
          <Text style={styles.title}>{first === last ? `Level ${last} complete!` : `Levels ${first} to ${last} complete!`}</Text>
          <View style={styles.party}>
            {recruited.map((id) => (
              <HeroPortrait key={id} id={id} size={56} />
            ))}
          </View>
          {finished.map((level) => (
            <View key={level.n} style={styles.block}>
              <Text style={styles.name}>{level.name}</Text>
              {levelGoals(level, snap).map((goal) => (
                <GoalLine key={goal.id} goal={goal} />
              ))}
            </View>
          ))}
          {next ? (
            <View style={[styles.block, styles.next]}>
              <Text style={styles.up}>{`Next: Level ${next.n}`}</Text>
              <Text style={styles.name}>{next.name}</Text>
              {levelGoals(next, snap).map((goal) => (
                <GoalLine key={goal.id} goal={goal} />
              ))}
            </View>
          ) : (
            <Text style={styles.all}>You finished every level. The keep is yours!</Text>
          )}
          <BigButton
            label={next ? `Start level ${next.n}` : 'Keep playing'}
            tone="green"
            style={styles.button}
            onPress={() => {
              seeLevels();
              router.navigate('/home');
            }}
          />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    zIndex: 60,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(43, 58, 66, 0.6)',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '100%',
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  body: { padding: 20, gap: 12 },
  star: { fontSize: 48, textAlign: 'center' },
  title: { fontFamily: fonts.display, fontSize: 30, textAlign: 'center', color: colors.ink },
  party: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  block: { gap: 6 },
  name: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.ink },
  next: { borderRadius: 18, padding: 14, backgroundColor: 'rgba(242, 193, 78, 0.25)' },
  up: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  all: { fontFamily: fonts.bodyBold, fontSize: 16, textAlign: 'center', color: colors.ink },
  button: { marginTop: 4 },
});
