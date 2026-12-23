import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { siteArt } from '../../data/buildingArt';
import type { RunRules } from '../../data/miniGames';
import { LANES, makeCourse, startRun, steer, stepRun, type Run, type Thing } from '../../game/escapeRun';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { CostIcon } from '../CostRow';
import { pressNow } from './pressNow';

const PINE = require('../../../assets/game/pine.png') as ImageSourcePropType;
const STUMP = require('../../../assets/game/pine-stump.png') as ImageSourcePropType;

/** Everyone runs down the screen, towards the player, so what comes next rises from the bottom. */
const HERO_Y = 0.36;
/** How far behind the trolls are with one, two and three logs left. */
const CHASE = [0.1, 0.16, 0.23, 0.31];
const TREE_EVERY = 0.24;

type Props = { rules: RunRules; active: boolean; onWin: () => void; onLose: () => void };

export function EscapeRun({ rules, active, onWin, onLose }: Props) {
  const [run, setRun] = useState<Run>(() => startRun(makeCourse(rules)));
  const [box, setBox] = useState({ w: 0, h: 0 });
  /** What is drawn slides after the lane and the trolls' distance, which both jump. */
  const [drawn, setDrawn] = useState({ lane: 1, chase: CHASE[3] });
  const now = useRef(run);
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });

  const go = (dir: -1 | 1) => {
    now.current = steer(now.current, dir);
  };

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = Date.now();
    const tick = () => {
      const t = Date.now();
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const before = now.current;
      const next = stepRun(before, dt);
      now.current = next;
      if (next.logs < before.logs) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      setRun(next);
      setDrawn((d) => ({
        lane: d.lane + (next.lane - d.lane) * Math.min(1, dt * 16),
        chase: d.chase + (CHASE[Math.min(3, next.logs)] - d.chase) * Math.min(1, dt * 4),
      }));
      if (next.status === 'won') ends.current.onWin();
      else if (next.status === 'lost') ends.current.onLose();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') go(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { w, h } = box;
  const { course, dist, logs } = run;
  const road = Math.min(w * 0.76, 420);
  const lane = road / LANES;
  const laneX = (n: number) => (w - road) / 2 + (n + 0.5) * lane;
  const y = (at: number) => (HERO_Y + at - dist) * h;
  const size = Math.min(lane * 0.95, h * 0.15);
  const safe = run.seconds < run.safeUntil && run.status === 'running';
  const blink = safe && Math.floor(run.seconds * 10) % 2 === 0;
  const firstTree = Math.floor((dist - HERO_Y) / TREE_EVERY) - 1;

  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <View style={styles.hud}>
        <View style={styles.logs} accessible accessibilityLabel={`${logs} of ${rules.logs} logs left`}>
          {Array.from({ length: rules.logs }, (_, i) => (
            <View key={i} style={{ opacity: i < logs ? 1 : 0.22 }}>
              <CostIcon kind="wood" size={22} />
            </View>
          ))}
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.min(100, (dist / course.end) * 100)}%` }]} />
        </View>
        <Text style={styles.village}>Village</Text>
      </View>
      <View style={styles.field} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {h > 0 ? (
          <>
            <View style={[styles.road, { left: (w - road) / 2 - 6, width: road + 12 }]} />
            {/* Worn marks between the lanes, so the ground can be seen to move. */}
            {[1, 2].flatMap((n) =>
              Array.from({ length: 9 }, (_, i) => {
                const at = (Math.floor((dist - HERO_Y) / 0.16) + i) * 0.16;
                return <View key={`${n}-${i}`} style={[styles.mark, { left: (w - road) / 2 + n * lane - 3, top: y(at), height: h * 0.06 }]} />;
              })
            )}
            {Array.from({ length: Math.ceil(1.4 / TREE_EVERY) + 1 }, (_, i) => firstTree + i).flatMap((n) =>
              [0, 1].map((side) => {
                const tall = size * (1.5 + 0.3 * Math.abs(Math.sin(n * 3 + side)));
                const left = side ? (w + road) / 2 + 2 : (w - road) / 2 - tall * 0.54 - 2;
                return (
                  <Image
                    key={`${n}-${side}`}
                    source={PINE}
                    style={{ position: 'absolute', left, top: y(n * TREE_EVERY + side * 0.1) - tall, width: tall * 0.54, height: tall }}
                    resizeMode="contain"
                  />
                );
              })
            )}
            <Image
              source={siteArt('castle', 2)}
              style={{ position: 'absolute', left: (w - road) / 2, top: y(course.end) + size * 0.2, width: road, height: road }}
              resizeMode="contain"
            />
            {course.things
              .filter((t) => !run.gone.includes(t.id) && t.at - dist < 1 - HERO_Y + 0.2 && t.at - dist > -HERO_Y - 0.1)
              .map((t) => (
                <Block key={t.id} thing={t} x={laneX(t.lane)} y={y(t.at)} size={size} />
              ))}
            {[-0.9, 0, 0.9].map((n, i) => (
              <View key={n} style={{ position: 'absolute', left: w / 2 + n * lane - size / 2, top: (HERO_Y - drawn.chase - (i === 1 ? 0 : 0.035)) * h - size * 0.9 }}>
                <Sprite who="troll" action="walk" size={size} cycleMs={420} phase={i * 0.3} dir={i === 2 ? -1 : 1} />
              </View>
            ))}
            <View style={{ position: 'absolute', left: laneX(drawn.lane) - size / 2, top: HERO_Y * h - size * 0.9, opacity: blink ? 0.35 : 1 }}>
              <View style={[styles.sled, { width: size * 0.8, left: size * 0.1, top: -size * 0.16 }]}>
                {Array.from({ length: logs }, (_, i) => (
                  <CostIcon key={i} kind="wood" size={size * 0.24} />
                ))}
              </View>
              <Sprite who="pip" action="walk" size={size} cycleMs={420} />
            </View>
          </>
        ) : null}
      </View>
      {/* Both halves of the screen steer, and the arrows sit below the path so they hide nothing. */}
      <View style={styles.halves}>
        <View style={styles.half} {...pressNow(() => go(-1))} accessible accessibilityRole="button" accessibilityLabel="Go left">
          <View style={styles.arrow}><Text style={styles.arrowText}>◀</Text></View>
        </View>
        <View style={styles.half} {...pressNow(() => go(1))} accessible accessibilityRole="button" accessibilityLabel="Go right">
          <View style={styles.arrow}><Text style={styles.arrowText}>▶</Text></View>
        </View>
      </View>
    </View>
  );
}

/** Its foot stands where it bumps. */
function Block({ thing, x, y, size }: { thing: Thing; x: number; y: number; size: number }) {
  const at = { position: 'absolute' as const, left: x - size / 2, top: y - size * 0.9 };
  if (thing.kind === 'troll') return <View style={at}><Sprite who="troll" action="attack" size={size} cycleMs={700} phase={(thing.id % 5) / 5} /></View>;
  if (thing.kind === 'stump') return <Image source={STUMP} style={[at, { width: size, height: size }]} resizeMode="contain" />;
  if (thing.kind === 'ice') return <View style={[styles.ice, { left: x - size * 0.48, top: y - size * 0.45, width: size * 0.96, height: size * 0.5, borderRadius: size * 0.25 }]}><View style={styles.shine} /></View>;
  return <View style={[styles.found, { left: x - size * 0.35, top: y - size * 0.7, width: size * 0.7, height: size * 0.7, borderRadius: size * 0.35 }]}><CostIcon kind="wood" size={size * 0.32} /></View>;
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  hud: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: 'rgba(43, 58, 66, 0.35)' },
  logs: { flexDirection: 'row', gap: 4 },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: 'rgba(255, 255, 255, 0.35)', overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: colors.gold },
  village: { fontFamily: fonts.displaySemi, fontSize: 15, color: colors.white },
  field: { flex: 1, marginBottom: 84, overflow: 'hidden', backgroundColor: '#6FB25E' },
  road: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#D9B27C', borderLeftWidth: 6, borderRightWidth: 6, borderColor: '#B98A52' },
  mark: { position: 'absolute', width: 6, borderRadius: 3, backgroundColor: 'rgba(150, 104, 56, 0.4)' },
  sled: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 3,
    borderRadius: 6,
    borderBottomWidth: 4,
    borderColor: '#6B4428',
    backgroundColor: '#B98A52',
  },
  ice: { position: 'absolute', backgroundColor: '#BFE6F5', borderWidth: 3, borderColor: '#6DB4D3' },
  shine: { width: '35%', height: 4, marginTop: 6, marginLeft: '18%', borderRadius: 2, backgroundColor: colors.white },
  found: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 224, 138, 0.9)', borderWidth: 3, borderColor: colors.goldDeep },
  halves: { ...StyleSheet.absoluteFill, flexDirection: 'row', zIndex: 10 },
  half: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: 8 },
  arrow: {
    width: '100%',
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 248, 232, 1)',
    borderWidth: 3,
    borderColor: colors.goldDeep,
  },
  arrowText: { fontSize: 28, color: colors.ink },
});
