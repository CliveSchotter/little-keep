import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { FLAG_FRAMES, GUARD_COLS, GUARD_ROWS, aimCell, aimDir, flagFrame, towerArt, watchCell } from '../data/towerArt';
import { ARROW_MS, type TowerShot, type TowerSlot } from '../game/towers';

/** A tower is drawn standing on its corner, so it rises above the slot. */
export const TOWER_W = 78;
export const TOWER_H = 134;
export const TOWER_LIFT = 36;
/** The bow, above the slot, and how far in front of the archer an arrow starts. */
const BOW_UP = TOWER_LIFT + TOWER_H * 0.25;
const BOW_OUT = 26;
/** How long the archer keeps aiming after the last troll has gone. */
const WARY_MS = 700;
const FRAME_MS = 40;

/** One cell of a sheet of frames. */
export function Cell({ source, col, row, cols, rows, x, y, w, h }: {
  source: ImageSourcePropType; col: number; row: number; cols: number; rows: number; x: number; y: number; w: number; h: number;
}) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden' }}>
      <Image
        source={source}
        style={{ position: 'absolute', left: -col * w, top: -row * h, width: cols * w, height: rows * h }}
        resizeMode="stretch"
      />
    </View>
  );
}

type Props = {
  level: number;
  /** Which tower it is, so they don't all move as one. */
  index: number;
  /** False once trolls have broken it: the archer has left and the flag is down. */
  manned: boolean;
  /** Under a shaman's ice: the archer can't move. */
  frozen: boolean;
  /** The direction of the troll in range, from `aimDir`. */
  aim: number | null;
  /** When this tower last shot. */
  shotAt: number;
};

/** A guard tower with its archer, who keeps watch, aims at trolls and shoots. */
export const GuardTower = memo(function GuardTower({ level, index, manned, frozen, aim, shotAt }: Props) {
  const art = towerArt(level);
  const [cells, setCells] = useState({ guard: 0, flag: 0 });
  const live = useRef({ aim, shotAt });
  live.current = { aim, shotAt };

  useEffect(() => {
    if (!manned || frozen) return;
    const t0 = Date.now() - index * 1370;
    let seenAt = 0;
    let lastAt = 0;
    let dir = 0;
    const timer = setInterval(() => {
      const now = Date.now();
      const { aim: at, shotAt: shot } = live.current;
      if (at !== null) {
        if (now - lastAt > WARY_MS) seenAt = now;
        lastAt = now;
        dir = at;
      }
      const guard = now - lastAt <= WARY_MS ? aimCell(dir, now - shot, now - seenAt) : watchCell(now - t0);
      const flag = flagFrame(now - t0);
      setCells((c) => (c.guard === guard && c.flag === flag ? c : { guard, flag }));
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [index, manned, frozen]);

  const { aspect, guard, flag } = art.boxes;
  const h = Math.min(TOWER_H, TOWER_W / aspect);
  const w = h * aspect;
  return (
    <View style={{ position: 'absolute', left: (TOWER_W - w) / 2, top: TOWER_H - h, width: w, height: h }}>
      <Image source={art.base} style={{ width: w, height: h }} resizeMode="stretch" />
      {manned ? (
        <>
          <Cell source={art.flag} col={cells.flag} row={0} cols={FLAG_FRAMES} rows={1} x={flag.x * w} y={flag.y * h} w={flag.w * w} h={flag.h * h} />
          <Cell
            source={art.guard}
            col={cells.guard % GUARD_COLS}
            row={Math.floor(cells.guard / GUARD_COLS)}
            cols={GUARD_COLS}
            rows={GUARD_ROWS}
            x={guard.x * w}
            y={guard.y * h}
            w={guard.w * w}
            h={guard.h * h}
          />
        </>
      ) : null}
      {frozen ? (
        <View style={styles.ice}>
          {[0.08, 0.36, 0.64].map((x, i) => (
            <View key={x} style={[styles.icicle, { left: `${x * 100}%`, height: 16 + (i % 2) * 10 }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

type Size = { w: number; h: number };
const px = (at: { x: number; y: number }, world: Size) => ({ x: (at.x / 100) * world.w, y: (at.y / 100) * world.h });

/** Which way the archer on this slot turns to face a troll. */
export function aimFrom(slot: TowerSlot, foe: { x: number; y: number } | null, world: Size): number | null {
  if (!foe) return null;
  const a = px(slot, world);
  const b = px(foe, world);
  return aimDir(b.x - a.x, b.y - (a.y - BOW_UP));
}

const STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** The streak behind an arrow and the sparks where it lands, for each tower level. The elf's are magic. */
const TRAILS = ['#FFF3B8', '#E4F0FF', '#FF8A5C', '#6FE8FF'];
const FLETCH = ['#F0442F', '#FFF8EA', '#F0442F', '#2AA7E0'];
const SPARKS = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3 + 0.3);

/** One arrow from an archer's bow to a troll, and the burst where it lands. Give it a new key for each shot. */
export function TowerArrow({ shot, world }: { shot: TowerShot; world: Size }) {
  const [fly] = useState(() => new Animated.Value(0));
  const [puff] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.sequence([
      Animated.timing(fly, { toValue: 1, duration: ARROW_MS, easing: Easing.linear, useNativeDriver: false }),
      Animated.timing(puff, { toValue: 1, duration: 240, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]);
    run.start();
    return () => run.stop();
  }, [fly, puff]);

  const [path] = useState(() => {
    const from = px(shot.from, world);
    const to = px(shot, world);
    from.y -= BOW_UP;
    const turn = Math.atan2(to.y - from.y, to.x - from.x);
    from.x += Math.cos(turn) * BOW_OUT;
    from.y += Math.sin(turn) * BOW_OUT;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const arc = Math.min(18, Math.hypot(dx, dy) * 0.12);
    return {
      to,
      x: STEPS.map((t) => from.x + dx * t),
      y: STEPS.map((t) => from.y + dy * t - arc * 4 * t * (1 - t)),
      turn: STEPS.map((t) => `${(Math.atan2(dy - arc * 4 * (1 - 2 * t), dx) * 180) / Math.PI}deg`),
    };
  });

  const at = Math.max(1, Math.min(TRAILS.length, shot.level)) - 1;
  const trail = TRAILS[at];
  const magic = at === TRAILS.length - 1;
  return (
    <View style={styles.sky} pointerEvents="none">
      <Animated.View
        style={[
          styles.arrow,
          {
            opacity: puff.interpolate({ inputRange: [0, 0.01], outputRange: [1, 0], extrapolate: 'clamp' }),
            transform: [
              { translateX: fly.interpolate({ inputRange: STEPS, outputRange: path.x }) },
              { translateY: fly.interpolate({ inputRange: STEPS, outputRange: path.y }) },
              { rotate: fly.interpolate({ inputRange: STEPS, outputRange: path.turn }) },
            ],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.trail,
            { backgroundColor: trail, height: magic ? 6 : 3, transform: [{ scaleX: fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.1, 1, 0.8] }) }] },
          ]}
        />
        {magic ? <View style={[styles.halo, { backgroundColor: trail }]} /> : null}
        <View style={[styles.shaft, magic && { backgroundColor: '#E9FCFF' }]} />
        <View style={[styles.fletch, { backgroundColor: FLETCH[at] }]} />
        <View style={[styles.tip, magic && { borderLeftColor: '#E9FCFF' }]} />
      </Animated.View>
      <Animated.View
        style={[
          styles.puff,
          {
            borderColor: trail,
            left: path.to.x - 13,
            top: path.to.y - 13,
            opacity: puff.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.95, 0] }),
            transform: [{ scale: puff.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.5] }) }],
          },
        ]}
      />
      {SPARKS.map((a) => (
        <Animated.View
          key={a}
          style={[
            styles.spark,
            {
              backgroundColor: trail,
              left: path.to.x - 5,
              top: path.to.y - 1.5,
              opacity: puff.interpolate({ inputRange: [0, 0.01, 0.6, 1], outputRange: [0, 1, 0.9, 0] }),
              transform: [
                { translateX: puff.interpolate({ inputRange: [0, 1], outputRange: [Math.cos(a) * 5, Math.cos(a) * 24] }) },
                { translateY: puff.interpolate({ inputRange: [0, 1], outputRange: [Math.sin(a) * 5, Math.sin(a) * 24] }) },
                { rotate: `${a}rad` },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ice: { position: 'absolute', left: -3, right: -3, top: 0, bottom: 0, borderRadius: 16, borderWidth: 3, borderColor: '#E9FCFF', backgroundColor: 'rgba(126, 214, 255, 0.5)' },
  icicle: { position: 'absolute', top: -3, width: 14, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, backgroundColor: '#E9FCFF' },
  sky: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 7 },
  arrow: { position: 'absolute', left: -20, top: -10, width: 40, height: 20, alignItems: 'center', justifyContent: 'center' },
  puff: { position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 4 },
  shaft: { position: 'absolute', left: 6, width: 24, height: 3, borderRadius: 1.5, backgroundColor: '#F4DFA8' },
  fletch: { position: 'absolute', left: 4, width: 8, height: 7, borderRadius: 2 },
  tip: {
    position: 'absolute', left: 28, width: 0, height: 0, borderTopWidth: 4, borderBottomWidth: 4, borderLeftWidth: 9,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#D3DDE8',
  },
  trail: { position: 'absolute', right: 34, width: 34, borderRadius: 3, opacity: 0.75, transformOrigin: 'right' },
  halo: { position: 'absolute', right: 0, width: 18, height: 18, borderRadius: 9, opacity: 0.45 },
  spark: { position: 'absolute', width: 10, height: 3, borderRadius: 2 },
});
