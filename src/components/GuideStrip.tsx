import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { siteArt } from '../data/buildingArt';
import type { BuildPlan, CostLine } from '../game/build';
import { campaignComplete, currentLevel, levelGoals } from '../game/progress';
import type { WallStep } from '../game/walls';
import { useKidsStore, useProgress } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';
import { GoalLine } from './GoalLine';

/** The height of the strip while it is rolled up, with its gap above. */
export const STRIP_PX = 66;

type Quest = { title: string; art?: ImageSourcePropType; cost: CostLine[] };
type Props = { plan: BuildPlan | null; quest?: Quest; wall: WallStep | null; /** What to do now, in a few words. */ say: string; hint: string; onPlan: () => void };

/**
 * The strip along the top of the map. It always says what to do now. Below that, rolled up, it shows how many level goals are done
 * and what is being saved for. A tap rolls it down over the map, with every goal and more about what to do.
 */
export function GuideStrip({ plan, quest, wall, say, hint, onPlan }: Props) {
  const up = useKidsStore((s) => s.goalsRolledUp);
  const roll = useKidsStore((s) => s.rollGoals);
  const snap = useProgress();
  const level = currentLevel(snap);
  const goals = campaignComplete(snap) ? [] : levelGoals(level, snap);
  const done = goals.filter((g) => g.done).length;
  const art = plan ? siteArt(plan.site, plan.level + 1) : quest?.art;
  const title = plan ? `${plan.level === 0 ? 'Build' : 'Upgrade'} next: ${plan.short}` : quest?.title;
  const forWall = plan && wall && plan.level > 0 && plan.site.startsWith('tower-');
  const cost = plan?.cost ?? quest?.cost ?? [];
  const costs = cost.map((line) => (
    <View key={line.kind} style={styles.bit}>
      <CostIcon kind={line.kind} size={12} />
      <Text style={styles.count}>{`${Math.floor(Math.min(line.have, line.need))}/${line.need}`}</Text>
    </View>
  ));

  return (
    <View style={[styles.panel, plan?.status === 'ready' && styles.ready]}>
      <Pressable
        style={styles.strip}
        hitSlop={{ top: 6, bottom: 4 }}
        accessibilityRole="button"
        accessibilityLabel={up ? 'Show the level goals' : 'Hide the level goals'}
        accessibilityState={{ expanded: !up }}
        onPress={() => roll(!up)}
      >
        <View style={styles.lines}>
          <Text style={styles.say} numberOfLines={1} accessibilityLiveRegion="polite">{say}</Text>
          <View style={styles.next}>
            {goals.length ? <Text style={styles.goals}>{up ? `Goals ${done}/${goals.length}` : `To finish level ${level.n}`}</Text> : null}
            {up ? (
              <>
                <Text style={styles.nextText} numberOfLines={1}>
                  {forWall ? `Tower for ${wall.name}` : plan ? plan.short : (title ?? hint)}
                </Text>
                {costs}
              </>
            ) : null}
          </View>
        </View>
        <View style={[styles.arrow, up ? styles.arrowDown : styles.arrowUp]} />
      </Pressable>

      {up ? null : (
        <>
          {goals.map((goal) => {
            const stay = goal.done || goal.tab === 'home';
            return (
              <Pressable key={goal.id} style={styles.goal} disabled={stay} accessibilityRole="button" onPress={() => router.navigate(`/${goal.tab}`)}>
                <GoalLine goal={goal} />
                {stay ? null : <Text style={styles.go}>›</Text>}
              </Pressable>
            );
          })}
          <Pressable style={[styles.plan, goals.length > 0 && styles.line]} disabled={!plan} onPress={onPlan} accessibilityRole="button">
            {art ? <Image source={art} style={styles.art} resizeMode="contain" /> : null}
            <View style={styles.copy}>
              {title ? (
                <View style={styles.head}>
                  <Text style={styles.title} numberOfLines={1}>
                    {title}
                  </Text>
                  {costs}
                </View>
              ) : null}
              <Text style={styles.hint}>{hint}</Text>
            </View>
          </Pressable>
          {wall && goals.some((g) => !g.done && (g.id === 'wall' || g.id === 'towers')) ? (
            <View style={[styles.wall, styles.line]}>
              <Text style={styles.wallName}>{`Next wall: ${wall.name}`}</Text>
              <Text style={styles.hint}>{wall.text}</Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 6,
    backgroundColor: colors.cream,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 10,
    zIndex: 14,
  },
  ready: { borderColor: colors.gold },
  strip: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 10 },
  goals: { fontFamily: fonts.displaySemi, fontSize: 13, color: colors.goldInk },
  lines: { flex: 1, gap: 1 },
  say: { fontFamily: fonts.display, fontSize: 17, lineHeight: 23, color: colors.ink },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nextText: { flex: 1, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  // A corner of a square, turned to point up or down.
  arrow: { width: 10, height: 10, borderColor: colors.goldDeep, borderRightWidth: 3, borderBottomWidth: 3, marginHorizontal: 4 },
  arrowUp: { marginTop: 5, transform: [{ rotate: '-135deg' }] },
  arrowDown: { marginTop: -5, transform: [{ rotate: '45deg' }] },
  goal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34 },
  go: { fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.goldDeep, paddingLeft: 8 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  wall: { paddingVertical: 6 },
  wallName: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.goldInk },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  art: { width: 46, height: 46 },
  copy: { flex: 1, gap: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: fonts.displaySemi, fontSize: 15, color: colors.ink },
  bit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  count: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink },
  hint: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 17, color: colors.inkSoft },
});
