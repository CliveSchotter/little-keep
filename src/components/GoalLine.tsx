import { StyleSheet, Text, View } from 'react-native';
import type { LevelGoal } from '../game/progress';
import { colors, fonts } from '../theme/theme';

/** A tick box and what to do. */
export function GoalLine({ goal, short }: { goal: LevelGoal; short?: boolean }) {
  return (
    <View style={[styles.line, short && styles.lineShort]} accessibilityLabel={`${goal.text}, ${goal.done ? 'done' : 'to do'}`}>
      <View style={[styles.box, goal.done && styles.boxDone]}>{goal.done ? <Text style={styles.tick}>✓</Text> : null}</View>
      <Text style={[styles.text, short && styles.textShort, goal.done && styles.textDone]}>{short ? goal.short : goal.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  lineShort: { gap: 6 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.inkSoft,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: colors.meadowDeep, borderColor: colors.meadowDeep },
  tick: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 16, color: colors.white },
  text: { flexShrink: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
  textShort: { fontSize: 14 },
  textDone: { color: colors.meadowDeep },
});
