import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { campaignComplete, currentLevel } from '../game/progress';
import { useKidsStore } from '../store/kidsStore';
import { TALL_PX, colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';

export function TopBar() {
  const short = useWindowDimensions().height < TALL_PX;
  const resources = useKidsStore((s) => s.resources);
  const carryingWood = useKidsStore((s) => s.carryingWood);
  const carryingCoins = useKidsStore((s) => s.carryingCoins);
  const name = useKidsStore((s) => s.playerName);
  const questsDone = useKidsStore((s) => s.questsDone);
  const recruited = useKidsStore((s) => s.recruited);
  const buildingLevels = useKidsStore((s) => s.buildingLevels);
  const snap = { questsDone, recruited, buildingLevels };
  const level = currentLevel(snap);
  const done = campaignComplete(snap);

  return (
    <View style={styles.wrap}>
      <View style={short && styles.oneRow}>
        <Text style={styles.hello} numberOfLines={1}>Hi, {name}!</Text>
        <Text style={[styles.chapter, short && styles.chapterShort]} numberOfLines={1}>
          {done ? 'Star Fair is done. The keep is yours.' : `Level ${level.n} · ${level.name}`}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.pill}>🍎 {Math.floor(resources.food)}</Text>
        <View style={[styles.pill, styles.iconPill]}>
          <CostIcon kind="wood" />
          <Text style={styles.pillText}>
            {Math.floor(resources.wood)}
            {carryingWood ? `+${carryingWood}` : ''}
          </Text>
        </View>
        <View style={[styles.pill, styles.iconPill]}>
          <CostIcon kind="coins" />
          <Text style={styles.pillText}>
            {Math.floor(resources.coins ?? 0)}
            {carryingCoins ? `+${carryingCoins}` : ''}
          </Text>
        </View>
        <Text style={styles.pill}>⭐ {Math.floor(resources.stars)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  oneRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  hello: {
    flexShrink: 1,
    fontFamily: fonts.displaySemi,
    fontSize: 22,
    color: colors.ink,
    marginBottom: 2,
  },
  chapter: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.inkSoft,
    marginBottom: 8,
  },
  chapterShort: { flexShrink: 0 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: {
    backgroundColor: colors.panel,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: colors.ink,
    overflow: 'hidden',
  },
  iconPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
});
