import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { siteArt } from '../data/buildingArt';
import type { BuildPlan } from '../game/build';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { FillPad } from './FillPad';
import { nameSize, useFieldScale } from './label';

/** A saved game fills the levels in just after the field appears. That isn't building. */
const SETTLE_MS = 1500;

type Props = {
  plan: BuildPlan;
  x: number;
  y: number;
  w: number;
  h: number;
  faded?: boolean;
  /** The hero is standing on the empty plot. */
  active: boolean;
  /** Drawn in place of the building's still picture. */
  art?: React.ReactNode;
  children?: React.ReactNode;
};

/** A plot on the field: the building with its name, or the square to stand on while there is none. */
export function BuildSpot({ plan, x, y, w, h, faded, active, art, children }: Props) {
  const scale = useFieldScale();
  const pop = useRef(new Animated.Value(1)).current;
  const born = useRef(Date.now());
  const seen = useRef(plan.level);
  /** An ending scene shows the camp without its name tags. */
  const bare = useKidsStore((s) => Boolean(s.scene));

  useEffect(() => {
    const grew = plan.level > seen.current;
    seen.current = plan.level;
    if (!grew || Date.now() - born.current < SETTLE_MS) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: false }).start();
  }, [plan.level, pop]);

  if (plan.level === 0) return <FillPad plan={plan} x={x} y={y} size={w} active={active} />;
  return (
    <View style={[styles.spot, { left: `${x}%`, top: `${y}%`, width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }]}>
      <Animated.View
        style={[styles.burst, { opacity: pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }) }]}
      />
      <Animated.View
        style={{
          width: w,
          height: h,
          opacity: faded ? 0.4 : 1,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }],
        }}
      >
        {art ?? <Image source={siteArt(plan.site, plan.level)} style={{ width: w, height: h }} resizeMode="contain" />}
      </Animated.View>
      <View style={[styles.tagHold, bare && styles.hidden]}>
        <View style={styles.tag}>
          <Text style={[styles.tagText, nameSize(11, scale)]}>{plan.maxLevel > 1 ? `${plan.short} ${plan.level}` : plan.short}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', alignItems: 'center' },
  hidden: { opacity: 0 },
  burst: {
    position: 'absolute',
    left: '5%',
    right: '5%',
    top: '10%',
    bottom: '5%',
    borderRadius: 999,
    backgroundColor: '#FFF3B8',
  },
  tagHold: { position: 'absolute', top: '88%', width: 150, alignItems: 'center', gap: 2 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cream,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  tagText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.ink },
});
