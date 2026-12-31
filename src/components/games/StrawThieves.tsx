import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ThiefRules } from '../../data/miniGames';
import { CARROT_ART, MOUND_ART, STRAW_MAN_ART } from '../../data/questArt';
import type { Luck } from '../../game/luck';
import { makeRaid, raidGot, stepRaid, tapHole, type Pop, type Raid } from '../../game/strawThieves';
import type { Got } from '../../game/tries';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { pressNow } from './pressNow';

const COLS = 3;
/** Seconds to come up, and to go down again. */
const RISE = 0.14;
const SINK = 0.3;

type Props = { rules: ThiefRules; luck: Luck; losses: number; active: boolean; onWin: () => void; onLose: (got: Got) => void };

export function StrawThieves({ rules, luck, losses, active, onWin, onLose }: Props) {
  const [raid, setRaid] = useState(() => makeRaid(rules, luck, losses));
  const [box, setBox] = useState({ w: 0, h: 0 });
  const now = useRef(raid);
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = Date.now();
    const tick = () => {
      const t = Date.now();
      const before = now.current;
      const next = stepRaid(before, Math.min(0.05, (t - last) / 1000));
      last = t;
      now.current = next;
      if (next.straw < before.straw) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      setRaid(next);
      if (next.status === 'won') ends.current.onWin();
      else if (next.status === 'lost') ends.current.onLose(raidGot(next));
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const tap = (hole: number) => {
    const next = tapHole(now.current, hole);
    if (next === now.current) return;
    Haptics.impactAsync(next.straw < now.current.straw ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    now.current = next;
    setRaid(next);
  };

  const rows = Math.ceil(rules.holes / COLS);
  const w = Math.min(box.w / COLS, 150);
  const h = Math.min(box.h / rows, w * 1.05);
  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <View style={styles.hud}>
        <Image source={STRAW_MAN_ART} style={styles.scarecrow} resizeMode="contain" />
        <View style={styles.info}>
          <View style={styles.bundles} accessible accessibilityLabel={`${raid.straw} bundles of straw left`}>
            {Array.from({ length: Math.max(raid.straw, rules.straw) }, (_, i) => (
              <Text key={i} style={[styles.bundle, i >= raid.straw && styles.bundleGone]}>🌾</Text>
            ))}
          </View>
          <View style={styles.time} accessible accessibilityLabel="Time until sunrise">
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (raid.seconds / rules.seconds) * 100)}%` }]} />
            </View>
            <Text style={styles.sun}>🌅</Text>
          </View>
          <Text style={styles.until}>Tap the trolls, not the carrots!</Text>
        </View>
      </View>
      <View style={styles.bed} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {h > 0 ? (
          <View style={{ width: w * COLS, height: h * rows, flexDirection: 'row', flexWrap: 'wrap' }}>
            {Array.from({ length: rules.holes }, (_, i) => (
              <Hole key={i} at={i} raid={raid} w={w} h={h} onTap={tap} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** How much of it shows, from 0 to 1. */
function shows(raid: Raid, pop: Pop): number {
  const over = raid.over[pop.id];
  if (over) return Math.max(0, 1 - (raid.seconds - over.at) / SINK);
  return Math.min(1, (raid.seconds - pop.at) / RISE);
}

function Hole({ at, raid, w, h, onTap }: { at: number; raid: Raid; w: number; h: number; onTap: (at: number) => void }) {
  const pop = raid.pops.find((p) => p.hole === at && p.at <= raid.seconds && raid.seconds < (raid.over[p.id]?.at ?? Infinity) + SINK);
  const over = pop ? raid.over[pop.id] : undefined;
  const size = Math.min(w * 0.92, h * 0.86);
  const up = pop ? shows(raid, pop) : 0;
  return (
    <View
      {...pressNow(() => onTap(at))}
      style={{ width: w, height: h }}
      testID={pop && !over ? `up-${pop.kind}` : undefined}
      accessible
      accessibilityRole="button"
      accessibilityLabel={pop && !over ? (pop.kind === 'carrot' ? 'A carrot' : 'A troll') : 'An empty hole'}
    >
      <View style={styles.still}>
        <Image source={MOUND_ART} style={{ position: 'absolute', left: w * 0.08, bottom: 2, width: w * 0.84, height: w * 0.44 }} resizeMode="contain" />
        {/* Cut off at the edge of the hole, so it comes up out of the ground. */}
        <View style={[styles.window, { height: h - w * 0.2 }]}>
          {pop ? (
            <View style={{ position: 'absolute', left: (w - size) / 2, bottom: -size * (1 - up) - size * 0.04, width: size, height: size }}>
              {pop.kind === 'carrot' ? (
                <Image source={CARROT_ART} style={{ width: size, height: size, transform: [{ scaleY: over?.how === 'squashed' ? 0.4 : 1 }] }} resizeMode="contain" />
              ) : (
                <>
                  <Sprite who="troll" action={over ? 'attack' : 'idle'} size={size} cycleMs={900} />
                  {pop.kind === 'pot' && !raid.bare.includes(pop.id) ? (
                    <View style={[styles.pot, { left: size * 0.22, top: size * 0.02, width: size * 0.56, height: size * 0.32, borderTopLeftRadius: size * 0.28, borderTopRightRadius: size * 0.28 }]} />
                  ) : null}
                </>
              )}
            </View>
          ) : null}
        </View>
        {over && over.how !== 'gone' ? (
          <Text style={[styles.word, { bottom: w * 0.46 }]}>{over.how === 'shooed' ? 'Shoo!' : over.how === 'stole' ? '−1 🌾' : 'Oops! −1 🌾'}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#7A5233' },
  hud: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#5C9E54' },
  scarecrow: { width: 84, height: 84 },
  info: { flex: 1, gap: 6 },
  bundles: { flexDirection: 'row', gap: 4 },
  bundle: { fontSize: 22 },
  bundleGone: { opacity: 0.25 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sun: { fontSize: 20, lineHeight: 24 },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: 'rgba(255, 255, 255, 0.35)', overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: colors.gold },
  until: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.white },
  bed: { flex: 1, margin: 10, alignItems: 'center', justifyContent: 'center' },
  still: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  window: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  pot: { position: 'absolute', backgroundColor: '#8D99A6', borderWidth: 3, borderBottomWidth: 6, borderColor: '#3A4550' },
  word: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: fonts.display, fontSize: 19, color: colors.white, textShadowColor: colors.ink, textShadowRadius: 5 },
});
