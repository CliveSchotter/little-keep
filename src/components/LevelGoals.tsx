import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { campaignComplete, currentLevel, levelGoals } from '../game/progress';
import { useKidsStore } from '../store/kidsStore';
import { TALL_PX, colors, fonts } from '../theme/theme';
import { GoalLine } from './GoalLine';

/** What finishes this level. Tap one that is still to do to open the tab where you do it. */
export function LevelGoals() {
  const questsDone = useKidsStore((s) => s.questsDone);
  const recruited = useKidsStore((s) => s.recruited);
  const buildingLevels = useKidsStore((s) => s.buildingLevels);
  const short = useWindowDimensions().height < TALL_PX;
  const snap = { questsDone, recruited, buildingLevels };
  if (campaignComplete(snap)) return null;
  const level = currentLevel(snap);

  return (
    <View style={[styles.card, short && styles.cardShort]}>
      <Text style={styles.title}>{short ? 'Goal' : `To finish level ${level.n}`}</Text>
      {levelGoals(level, snap).map((goal) => (
        <Pressable
          key={goal.id}
          style={styles.row}
          disabled={goal.done}
          accessibilityRole="button"
          onPress={() => router.navigate(`/${goal.tab}`)}
        >
          <GoalLine goal={goal} short={short} />
          {goal.done ? null : <Text style={[styles.go, short && styles.goShort]}>›</Text>}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
  },
  cardShort: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, paddingVertical: 1, paddingHorizontal: 10 },
  title: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.inkSoft },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30 },
  goShort: { paddingLeft: 4 },
  go: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.goldDeep, paddingLeft: 8 },
});
