import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { campaignComplete, currentLevel } from '../game/progress';
import { useKidsStore } from '../store/kidsStore';
import { TALL_PX, colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';
import { SoundButton } from './GameSounds';

/** `slim` leaves out the greeting, so everything fits one row and the map gets the space. */
export function TopBar({ slim }: { slim?: boolean }) {
  const short = useWindowDimensions().height < TALL_PX;
  const resources = useKidsStore((s) => s.resources);
  const carryingWood = useKidsStore((s) => s.carryingWood);
  const carryingCoins = useKidsStore((s) => s.carryingCoins);
  const name = useKidsStore((s) => s.playerName);
  const snap = { levelsSeen: useKidsStore((s) => s.levelsSeen) };
  const level = currentLevel(snap);
  const done = campaignComplete(snap);

  const pill = [styles.pill, slim && styles.pillSlim];

  return (
    <View style={[styles.wrap, slim && styles.wrapSlim]}>
      {slim ? null : <View style={short && styles.oneRow}>
        <Text style={styles.hello} numberOfLines={1}>Hi, {name}!</Text>
        <Text style={[styles.chapter, short && styles.chapterShort]} numberOfLines={1}>
          {done ? 'The Pinewood is safe' : `Level ${level.n} · ${level.name}`}
        </Text>
      </View>}
      <View style={[styles.row, slim && styles.rowSlim]}>
        <Text style={pill}>🍎 {Math.floor(resources.food)}</Text>
        <View style={[pill, styles.iconPill]}>
          <CostIcon kind="wood" />
          <Text style={styles.pillText}>
            {Math.floor(resources.wood)}
            {carryingWood ? `+${carryingWood}` : ''}
          </Text>
        </View>
        <View style={[pill, styles.iconPill]}>
          <CostIcon kind="coins" />
          <Text style={styles.pillText}>
            {Math.floor(resources.coins ?? 0)}
            {carryingCoins ? `+${carryingCoins}` : ''}
          </Text>
        </View>
        <Text style={pill}>⭐ {Math.floor(resources.stars)}</Text>
        {slim ? (
          <Text style={styles.levelSlim} numberOfLines={1}>
            {done ? 'All won' : `Lv ${level.n}`}
          </Text>
        ) : (
          <View style={styles.space} />
        )}
        <SoundButton />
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
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: {
    backgroundColor: colors.panel,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.ink,
    overflow: 'hidden',
  },
  wrapSlim: { paddingHorizontal: 10, paddingBottom: 6 },
  rowSlim: { gap: 5, flexWrap: 'nowrap', alignItems: 'center' },
  pillSlim: { paddingHorizontal: 8, paddingVertical: 4 },
  levelSlim: { flex: 1, textAlign: 'right', fontFamily: fonts.displaySemi, fontSize: 15, color: colors.ink },
  space: { flex: 1 },
  iconPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
});
