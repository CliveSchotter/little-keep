import { StyleSheet, Text, View } from 'react-native';
import type { CostLine } from '../game/build';
import { colors, fonts } from '../theme/theme';

export function CostIcon({ kind, size = 16 }: { kind: CostLine['kind']; size?: number }) {
  if (kind === 'food') return <Text style={{ fontSize: size, lineHeight: size * 1.3 }}>🍎</Text>;
  if (kind === 'coins') {
    return <View style={[styles.coin, { width: size, height: size, borderRadius: size / 2 }]} />;
  }
  return (
    <View style={[styles.log, { width: size * 1.35, height: size * 0.72, borderRadius: size * 0.3 }]}>
      <View style={[styles.logEnd, { width: size * 0.42, borderRadius: size * 0.2 }]} />
    </View>
  );
}

const WORD = { wood: 'Wood', coins: 'Coins', food: 'Food' } as const;

/** What you have against what it costs, with a bar that fills and turns green when there is enough. */
export function CostRow({ cost }: { cost: CostLine[] }) {
  return (
    <View style={styles.row}>
      {cost.map((line) => {
        const enough = line.have >= line.need;
        const have = Math.floor(Math.min(line.have, line.need));
        return (
          <View
            key={line.kind}
            style={[styles.cell, enough && styles.cellOk]}
            accessible
            accessibilityLabel={`${WORD[line.kind]}: ${have} of ${line.need}`}
          >
            <View style={styles.head}>
              <CostIcon kind={line.kind} size={18} />
              <Text style={styles.word}>{WORD[line.kind]}</Text>
              <Text style={styles.count}>{enough ? `✓ ${line.need}` : `${have} / ${line.need}`}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(have / line.need) * 100}%` }, enough && styles.fillOk]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  coin: { backgroundColor: colors.gold, borderWidth: 2, borderColor: '#B9831C' },
  log: { backgroundColor: '#A8642F', borderWidth: 1.5, borderColor: '#4A2E16', alignItems: 'flex-end', overflow: 'hidden' },
  logEnd: { height: '100%', backgroundColor: '#E9BE84' },
  row: { flexDirection: 'row', gap: 10 },
  cell: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  cellOk: { borderColor: colors.meadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.inkSoft },
  count: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.ink },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.gold },
  fillOk: { backgroundColor: colors.meadow },
});
