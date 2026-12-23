import { memo } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { HEROES } from '../data/catalog';
import { HELP_CHOP_MS, MEND_MS, type Helper } from '../game/helpers';
import { colors, fonts } from '../theme/theme';
import { IDLE_MS, Sprite } from './Actor';

export const HELPER_SIZE = 54;
const STEP_MS = 520;
const STRIKE_MS = 420;

type Props = Pick<Helper, 'id' | 'face' | 'doing' | 'struckAt' | 'wood'> & { at: Animated.ValueXY };

/** A hero at work in the camp while the player is somebody else. The field moves `at` every frame, so this only draws again when they start something new. */
export const CampHelper = memo(function CampHelper({ id, face, doing, struckAt, wood, at }: Props) {
  const action = doing === 'fight' ? 'attack' : doing === 'mend' ? 'chop' : doing;
  const cycle = { idle: IDLE_MS, walk: STEP_MS, attack: STRIKE_MS, chop: doing === 'mend' ? MEND_MS / 2 : HELP_CHOP_MS / 3 }[action];
  return (
    <Animated.View
      style={[
        styles.wrap,
        { transform: [{ translateX: Animated.add(at.x, -HELPER_SIZE / 2) }, { translateY: Animated.add(at.y, -HELPER_SIZE / 2) }] },
      ]}
    >
      <View style={styles.shadow} />
      {Array.from({ length: wood }, (_, i) => (
        <View key={i} style={[styles.log, { left: face > 0 ? -8 : HELPER_SIZE - 8, bottom: 14 + i * 6 }]} />
      ))}
      <View style={id === 'blink' ? styles.flying : undefined}>
        <Sprite who={id} action={action} size={HELPER_SIZE} dir={face} cycleMs={cycle} take={doing === 'fight' ? struckAt : 0} />
      </View>
      {doing === 'mend' ? <Text style={styles.tool}>🔨</Text> : null}
      <Text style={styles.name} numberOfLines={1}>
        {HEROES.find((h) => h.id === id)?.name}
      </Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  // Over the towers and walls they work at, under the trolls.
  wrap: { position: 'absolute', left: 0, top: 0, width: HELPER_SIZE, height: HELPER_SIZE, alignItems: 'center', zIndex: 5 },
  shadow: { position: 'absolute', bottom: 0, width: 34, height: 10, borderRadius: 999, backgroundColor: 'rgba(14, 44, 26, 0.3)' },
  // Blink crosses the wall through the air.
  flying: { marginTop: -10, marginBottom: 10 },
  log: { position: 'absolute', width: 16, height: 6, borderRadius: 3, backgroundColor: '#8B5A2B', borderWidth: 1.5, borderColor: '#4A2E16' },
  tool: { position: 'absolute', right: -6, top: -6, fontSize: 16 },
  name: {
    position: 'absolute',
    top: HELPER_SIZE - 3,
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.white,
    backgroundColor: 'rgba(43, 58, 66, 0.72)',
    paddingHorizontal: 6,
    borderRadius: 7,
    overflow: 'hidden',
  },
});
