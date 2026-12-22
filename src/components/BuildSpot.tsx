import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { siteArt } from '../data/buildingArt';
import type { BuildPlan } from '../game/build';
import { colors, fonts } from '../theme/theme';
import { CostIcon } from './CostRow';

/** A saved game fills the levels in just after the field appears. That isn't building. */
const SETTLE_MS = 1500;

type Props = {
  plan: BuildPlan;
  x: number;
  y: number;
  w: number;
  h: number;
  faded?: boolean;
  children?: React.ReactNode;
};

/** A plot on the field: the empty site or its building, with a tag saying what it is and what it needs. */
export function BuildSpot({ plan, x, y, w, h, faded, children }: Props) {
  const pop = useRef(new Animated.Value(1)).current;
  const born = useRef(Date.now());
  const seen = useRef(plan.level);

  useEffect(() => {
    const grew = plan.level > seen.current;
    seen.current = plan.level;
    if (!grew || Date.now() - born.current < SETTLE_MS) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 60, useNativeDriver: false }).start();
  }, [plan.level, pop]);

  const empty = plan.level === 0;
  const locked = plan.status === 'locked';
  const ready = plan.status === 'ready';
  return (
    <View style={[styles.spot, { left: `${x}%`, top: `${y}%`, width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }]}>
      <Animated.View
        style={[styles.burst, { opacity: pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }) }]}
      />
      <Animated.View
        style={{
          width: w,
          height: h,
          opacity: faded ? 0.4 : empty && locked ? 0.55 : 1,
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }],
        }}
      >
        <Image source={siteArt(plan.site, plan.level)} style={{ width: w, height: h }} resizeMode="contain" />
      </Animated.View>
      <View style={styles.tagHold}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{empty ? plan.short : `${plan.short} ${plan.level}`}</Text>
        </View>
        {ready ? (
          <View style={[styles.tag, styles.tagReady]}>
            <Text style={styles.tagReadyText}>{empty ? 'Build' : 'Upgrade'}</Text>
          </View>
        ) : null}
        {empty && plan.lock ? (
          <View style={[styles.tag, styles.costTag]}>
            <Text style={styles.tagText}>{`🔒 ${plan.lock}`}</Text>
          </View>
        ) : null}
        {empty && plan.status === 'short' ? (
          <View style={[styles.tag, styles.costTag]}>
            {plan.cost.map((line) => (
              <View key={line.kind} style={styles.costBit}>
                <CostIcon kind={line.kind} size={11} />
                <Text style={styles.tagText}>{`${Math.floor(Math.min(line.have, line.need))}/${line.need}`}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', alignItems: 'center' },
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
  tagReady: {
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.goldDeep,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 12,
  },
  tagReadyText: { fontFamily: fonts.displaySemi, fontSize: 13, color: colors.ink },
  costTag: { gap: 7 },
  costBit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
