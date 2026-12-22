import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { siteArt } from '../data/buildingArt';
import type { BuildPlan } from '../game/build';
import { colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';

/** The strip along the top: what to build next, how close you are, and what to do now. Tap it for details. */
export function BuildGuide({ plan, hint, onPress }: { plan: BuildPlan | null; hint: string; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.strip, plan?.status === 'ready' && styles.ready]}
      disabled={!plan}
      onPress={onPress}
      accessibilityRole="button"
    >
      {plan ? <Image source={siteArt(plan.site, plan.level + 1)} style={styles.art} resizeMode="contain" /> : null}
      <View style={styles.copy}>
        {plan ? (
          <View style={styles.head}>
            <Text style={styles.title} numberOfLines={1}>
              {`${plan.level === 0 ? 'Build' : 'Upgrade'} next: ${plan.short}`}
            </Text>
            {plan.cost.map((line) => (
              <View key={line.kind} style={styles.bit}>
                <CostIcon kind={line.kind} size={12} />
                <Text style={styles.count}>{`${Math.floor(Math.min(line.have, line.need))}/${line.need}`}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.hint} numberOfLines={2}>
          {hint}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 8,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.panel,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    zIndex: 12,
  },
  ready: { borderColor: colors.gold, backgroundColor: colors.cream },
  art: { width: 46, height: 46 },
  copy: { flex: 1, gap: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: fonts.displaySemi, fontSize: 15, color: colors.ink },
  bit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  count: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.ink },
  hint: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 17, color: colors.inkSoft },
});
