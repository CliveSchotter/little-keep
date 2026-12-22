import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import type { TrollMark } from '../game/raids';
import { colors, fonts } from '../theme/theme';

const TROLL_ART = require('../../assets/game/troll.png') as ImageSourcePropType;
const SIZE = 48;

/** Red markers that lead to trolls: at the screen edge for one out of view, over the head of one in the camp. */
export function TrollMarkers({ marks, now }: { marks: TrollMark[]; now: number }) {
  const beat = now % 700 < 350;
  return marks.map((m) =>
    m.edge ? (
      <View key={m.id} style={[styles.badge, { left: m.x - SIZE / 2, top: m.y - SIZE / 2 }]}>
        <Image source={TROLL_ART} style={styles.face} resizeMode="contain" />
        <View style={[styles.spin, { transform: [{ rotate: `${m.deg}deg` }] }]}>
          <View style={[styles.tip, { right: beat ? -13 : -9 }]} />
        </View>
        {m.count > 1 ? (
          <View style={styles.count}>
            <Text style={styles.countText}>{m.count}</Text>
          </View>
        ) : null}
      </View>
    ) : (
      <View key={m.id} style={[styles.over, { left: m.x - 14, top: m.y - 14 + (beat ? 0 : 6) }]} />
    )
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.cream,
    borderWidth: 4,
    borderColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 11,
    pointerEvents: 'none',
  },
  face: { width: 34, height: 34 },
  spin: { position: 'absolute', left: -4, top: -4, width: SIZE, height: SIZE, justifyContent: 'center' },
  tip: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderLeftWidth: 12,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.coral,
  },
  count: {
    position: 'absolute',
    right: -8,
    top: -10,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.white },
  over: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderRightWidth: 14,
    borderTopWidth: 20,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.coral,
    zIndex: 11,
    pointerEvents: 'none',
  },
});
