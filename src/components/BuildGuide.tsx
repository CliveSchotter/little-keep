import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { siteArt } from '../data/buildingArt';
import type { BuildPlan, CostLine } from '../game/build';
import { colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';

/** The strip along the top: what to build next or where the map's goal is, how close you are, and what to do now. Tap it for details. */
type Quest = { title: string; art: ImageSourcePropType; cost: CostLine[] };
type Props = { plan: BuildPlan | null; quest?: Quest; hint: string; onPress: () => void };

export function BuildGuide({ plan, quest, hint, onPress }: Props) {
  const art = plan ? siteArt(plan.site, plan.level + 1) : quest?.art;
  const title = plan ? `${plan.level === 0 ? 'Build' : 'Upgrade'} next: ${plan.short}` : quest?.title;
  const cost = plan?.cost ?? quest?.cost ?? [];
  return (
    <Pressable
      style={[styles.strip, plan?.status === 'ready' && styles.ready]}
      disabled={!plan}
      onPress={onPress}
      accessibilityRole="button"
    >
      {art ? <Image source={art} style={styles.art} resizeMode="contain" /> : null}
      <View style={styles.copy}>
        {title ? (
          <View style={styles.head}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {cost.map((line) => (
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
