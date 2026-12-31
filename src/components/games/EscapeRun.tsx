import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageStyle } from 'react-native';
import { HERO_ART } from '../../data/heroArt';
import type { RunRules } from '../../data/miniGames';
import { GLOW_ART, ROAD_ART, RUN_ART, SKY_ART, SLED_ART } from '../../data/runArt';
import { jump, jumpPart, makeCourse, runGot, startRun, steer, stepRun, type Run, type Thing } from '../../game/escapeRun';
import type { Got } from '../../game/tries';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { CostIcon } from '../CostRow';
import { pressNow, useSwipe } from './pressNow';

/**
 * The camera hangs behind the sled. The road is a flat picture tilted away by the browser or phone, and `eye`
 * does the same sum for everything that stands on it. Heights are shares of the field, and the sled is at size 1.
 */
const TILT = 65;
const SIN = Math.sin((TILT * Math.PI) / 180);
const COS = Math.cos((TILT * Math.PI) / 180);
const SLED_Y = 0.75;
const HORIZON = 0.25;
const DEPTH = ((SLED_Y - HORIZON) * SIN) / COS;
/** How far ahead things come into view, in screens. */
const FAR = 5;
/** And how far behind the sled the bottom of the screen lies. */
const NEAR = 0.42;
/** The road picture is five lanes wide and twice as wide as high, and is kept small so phones can hold it. */
const ROAD_LANES = 5;
const ROAD_SHRINK = 2;
/** The snow beside it, the same as in scripts/build-run-art.py. */
const GROUND = '#D9E6F2';

/** How far behind the trolls are with no, one, two and three logs left, in screens. */
const CHASE = [0.1, 0.24, 0.32, 0.5];
/** After a bump they jump closer for a moment. */
const LUNGE = 0.08;
const TREE_EVERY = 0.5;
const WON_SECONDS = 1.5;
const LOST_SECONDS = 1.2;
/** How long the buttons are explained at the start. */
const TIP_SECONDS = 5;

type Props = { rules: RunRules; active: boolean; /** With the golden logs that were picked up. */ onWin: (golds: number) => void; onLose: (got: Got) => void };

export function EscapeRun({ rules, active, onWin, onLose }: Props) {
  const [shown, setShown] = useState(() => ({
    run: startRun(makeCourse(rules)),
    /** Drawn lane and distance to the trolls slide after the real ones, which jump. */
    lane: 1,
    lean: 0,
    chase: CHASE[3],
    hitAt: -9,
    goldAt: -9,
    /** Road covered after the finish, and how long ago that was. */
    beyond: 0,
    over: 0,
  }));
  const [box, setBox] = useState({ w: 0, h: 0 });
  const now = useRef(shown.run);
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });

  const act = (move: (run: Run) => Run) => {
    const next = move(now.current);
    if (next !== now.current) Haptics.selectionAsync().catch(() => undefined);
    now.current = next;
  };
  const left = () => act((r) => steer(r, -1));
  const right = () => act((r) => steer(r, 1));
  const swipe = useSwipe((way, x) => {
    if (way === 'up') act(jump);
    else if (way === 'left' || (way === 'tap' && x < box.w / 2)) left();
    else right();
  });

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = Date.now();
    let over = 0;
    const tick = () => {
      const t = Date.now();
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const before = now.current;
      const next = stepRun(before, dt);
      now.current = next;
      const bumped = next.logs < before.logs;
      const struck = next.golds > before.golds;
      if (struck) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      if (bumped) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      if (next.status !== 'running') over += dt;
      setShown((s) => {
        const sway = (next.lane - s.lane) * Math.min(1, dt * 14);
        const hitAt = bumped ? next.seconds : s.hitAt;
        const lunge = next.logs < rules.logs && next.seconds - hitAt < 0.9 ? LUNGE : 0;
        const chase = next.status === 'won' ? 1.2 : next.status === 'lost' ? 0.02 : CHASE[Math.min(3, next.logs)] - lunge;
        const drift = next.status === 'won' ? Math.max(0.25, 1 - over / WON_SECONDS) : next.status === 'lost' ? Math.max(0, 1 - over * 2.5) : 0;
        return {
          run: next,
          lane: s.lane + sway,
          lean: s.lean + (Math.max(-1, Math.min(1, next.lane - s.lane)) - s.lean) * Math.min(1, dt * 18),
          chase: s.chase + (chase - s.chase) * Math.min(1, dt * (next.status === 'won' ? 1.5 : 5)),
          hitAt,
          goldAt: struck ? next.seconds : s.goldAt,
          beyond: s.beyond + drift * rules.speed[1] * 0.7 * dt,
          over,
        };
      });
      if (next.status === 'won' && over > WON_SECONDS) ends.current.onWin(next.golds);
      else if (next.status === 'lost' && over > LOST_SECONDS) ends.current.onLose(runGot(next));
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, rules]);

  const keys = useRef({ left, right, up: () => act(jump) });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.current.left();
      if (e.key === 'ArrowRight' || e.key === 'd') keys.current.right();
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') {
        e.preventDefault();
        keys.current.up();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { run } = shown;
  const { course, logs } = run;
  const done = Math.min(1, run.dist / course.end);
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
        <View style={styles.golds} accessible accessibilityLabel={`${run.golds} golden logs`}>
          <Image source={RUN_ART.gold.source} style={[styles.gold, !run.golds && { opacity: 0.4 }]} resizeMode="contain" />
          <Text style={styles.goldN}>{run.golds}</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${done * 100}%` }]} />
          <Image source={HERO_ART.pip} style={[styles.marker, { left: `${done * 100}%` }]} resizeMode="contain" />
        </View>
        <Image source={RUN_ART.cabin.source} style={styles.home} resizeMode="contain" accessibilityLabel="The village" />
      </View>
      <View style={styles.field} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...swipe}>
        {box.h > 0 ? <Scene {...shown} w={box.w} h={box.h} /> : null}
        {run.seconds < TIP_SECONDS && run.status === 'running' ? (
          <View style={styles.tip}>
            <Text style={styles.tipText}>Steer with ◀ and ▶. Jump over low things!</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.buttons}>
        <Button label="Go left" glyph="◀" onPress={left} />
        <Button label="Jump" glyph="▲" word="Jump" onPress={() => act(jump)} />
        <Button label="Go right" glyph="▶" onPress={right} />
      </View>
    </View>
  );
}

function Button({ label, glyph, word, onPress }: { label: string; glyph: string; word?: string; onPress: () => void }) {
  return (
    <View style={[styles.button, word ? styles.jump : null]} {...pressNow(onPress)} accessible accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.glyph}>{glyph}</Text>
      {word ? <Text style={styles.word}>{word}</Text> : null}
    </View>
  );
}

type SceneProps = { run: Run; lane: number; lean: number; chase: number; hitAt: number; goldAt: number; beyond: number; over: number; w: number; h: number };

function Scene({ run, lane: heroLane, lean, chase, hitAt, goldAt, beyond, over, w, h }: SceneProps) {
  const { course, seconds, logs, status } = run;
  const dist = run.dist + beyond;
  const t = seconds + over;
  const lane = Math.min(w * 0.27, h * 0.24, 130);
  const depth = DEPTH * h;

  /** Where a spot on the ground is on screen: `ahead` screens past the sled and `side` lanes right of the middle. */
  const eye = (ahead: number, side: number) => {
    const s = ahead * h;
    const k = depth / (depth + s * SIN);
    // The camera follows the sled a little.
    return { k, x: w / 2 + (side - (heroLane - 1) * 0.35) * lane * k, y: SLED_Y * h - s * COS * k };
  };

  const items: { at: number; node: ReactNode }[] = [];
  const stand = (key: string, art: (typeof SLED_ART)[number], at: number, side: number, more?: { flip?: boolean; glow?: number; grow?: number }) => {
    const ahead = at - dist;
    if (ahead > FAR || ahead < -NEAR) return;
    const p = eye(ahead, side);
    items.push({ at, node: <Picture key={key} art={art} lane={lane} x={p.x} y={p.y} k={p.k} fade={Math.min(1, (FAR - ahead) / 0.9)} {...more} /> });
  };

  const first = Math.ceil((dist - NEAR) / TREE_EVERY);
  for (let n = first; n * TREE_EVERY < dist + FAR; n++) {
    const at = n * TREE_EVERY;
    if (at > course.end - 0.2) break;
    for (const side of [-1, 1]) {
      const r = Math.abs(Math.sin(n * 12.9 + side * 4.1));
      stand(`a${n}${side}`, RUN_ART[r < 0.4 ? 'pine0' : r < 0.75 ? 'pine1' : 'pine2'], at + r * 0.2, side * (2.35 + r * 0.35), { grow: 1 + r * 0.35 });
      stand(`b${n}${side}`, RUN_ART[r < 0.5 ? 'pine1' : 'pine0'], at + 0.25 - r * 0.15, side * (3.7 + r * 0.9), { grow: 1.35 });
      if ((n + (side > 0 ? 3 : 0)) % 6 === 0) stand(`l${n}${side}`, RUN_ART.lantern, at + 0.05, side * 1.72, { flip: side > 0, glow: 1.5 });
    }
  }
  // The village lies behind the gate where the run ends.
  const end = course.end;
  stand('gate', RUN_ART.gate, end + 0.12, 0, { glow: 0 });
  stand('fire', RUN_ART.bonfire, end + 1.75, 0, { glow: 3.2 });
  [[-2.4, 0.5], [2.45, 0.6], [-2.2, 1.25], [2.3, 1.4], [-1.3, 2.3], [1.35, 2.35], [-3.8, 1], [3.9, 1.1]].forEach(([side, ahead], i) => stand(`c${i}`, RUN_ART.cabin, end + ahead, side, { glow: 1.2 }));

  for (const thing of course.things) {
    if (run.gone.includes(thing.id) || thing.at - dist > FAR || thing.at - dist < -NEAR) continue;
    if (thing.kind === 'troll') {
      const p = eye(thing.at - dist, thing.lane - 1);
      const size = lane * 1.05;
      items.push({
        at: thing.at,
        node: (
          <View key={thing.id} style={at(p.x, p.y, p.k, size, size, 0.06, Math.min(1, (FAR - thing.at + dist) / 0.9))}>
            <Shadow wide={size * 0.8} />
            <Sprite who="troll" action="attack" size={size} cycleMs={700} phase={(thing.id % 5) / 5} />
          </View>
        ),
      });
    } else stand(`t${thing.id}`, THING_ART[thing.kind], thing.at, thing.lane - 1, thing.kind === 'log' ? { glow: 1.3 } : thing.kind === 'gold' ? { glow: 1.9 } : undefined);
  }
  items.sort((a, b) => b.at - a.at);

  const part = status === 'running' ? jumpPart(run) : null;
  const up = part === null ? 0 : 4 * part * (1 - part) * lane * 0.95;
  const landed = seconds - run.jumpedAt - course.rules.jump;
  const since = seconds - hitAt + over;
  const got = seconds - goldAt + over;
  const shake = since < 0.35 ? Math.sin(since * 70) * 7 * (1 - since / 0.35) : 0;
  const hero = eye(0, heroLane - 1);
  const blink = seconds < run.safeUntil && status === 'running' && Math.floor(seconds * 10) % 2 === 0;

  // One picture is as high as it is far; it slides by its own height and starts again.
  const tile = (ROAD_LANES * lane) / 2;
  const roll = (dist * h) % tile;
  const start = -NEAR * h - tile;
  const tiles = Math.ceil((FAR * h * 1.15 - start) / tile) + 1;
  const flat = tile / ROAD_SHRINK;
  const roadHigh = tiles * flat;
  const skyWide = Math.max(w * 1.12, h * 0.86);

  const puff = (key: string, x: number, y: number, size: number, opacity: number) => (
    <View key={key} style={[styles.puff, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, opacity }]} />
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.scene, { transform: [{ translateX: shake }, { translateY: shake * 0.6 }] }]}>
      <Image
        source={SKY_ART}
        style={{ position: 'absolute', bottom: h * (1 - HORIZON) - 2, left: Math.max(w - skyWide + 9, w / 2 - skyWide * 0.6) - (heroLane - 1) * 8, width: skyWide, height: skyWide * 0.35 }}
        resizeMode="stretch"
      />
      <View style={[styles.ground, { top: HORIZON * h }]} />
      <View
        style={{
          position: 'absolute',
          left: w / 2 - tile / ROAD_SHRINK,
          top: SLED_Y * h - roadHigh,
          width: flat * 2,
          height: roadHigh,
          transformOrigin: '50% 100%',
          transform: [
            { perspective: depth },
            { rotateX: `${TILT}deg` },
            { translateX: -(heroLane - 1) * 0.35 * lane },
            { translateY: -start - tile + roll },
            { scale: ROAD_SHRINK },
          ],
        }}
      >
        <RoadTiles tiles={tiles} wide={flat * 2} high={flat} />
      </View>
      <LinearGradient colors={['#F6DCC4', 'rgba(240, 222, 214, 0.75)', 'rgba(228, 230, 240, 0)']} style={{ position: 'absolute', left: 0, right: 0, top: HORIZON * h - 2, height: h * 0.13 }} />

      {items.filter((i) => i.at > dist).map((i) => i.node)}

      <View style={[styles.shadow, { left: hero.x - lane * 0.4, top: hero.y - lane * 0.12, width: lane * 0.8, height: lane * 0.24, opacity: up ? 0.5 : 1 }]} />
      {part === null && status !== 'lost'
        ? Array.from({ length: 10 }, (_, i) => {
            const age = (t * 2.6 + i / 10) % 1;
            const side = i % 2 ? 1 : -1;
            return puff(`s${i}`, hero.x + side * lane * (0.3 + age * 0.3), hero.y + age * h * 0.13 - age * (1 - age) * lane * 0.5, lane * (0.08 + age * 0.2), 0.85 * (1 - age));
          })
        : null}
      <View
        style={{
          position: 'absolute',
          left: hero.x - lane * 0.6,
          top: hero.y - lane * 1.9 - up,
          width: lane * 1.2,
          height: lane * 2,
          opacity: blink ? 0.45 : 1,
          transformOrigin: '50% 95%',
          transform: [{ rotate: `${lean * 13 + Math.sin(t * 23) * (up ? 0 : 1)}deg` }, { scale: 1 + up / lane / 9 }],
        }}
      >
        <View style={{ position: 'absolute', left: lane * 0.075, bottom: lane * 0.36 }}>
          <Sheet art={RUN_ART.pip} wide={lane * RUN_ART.pip.lanes} frame={Math.floor(t * 11)} />
        </View>
        <Image source={SLED_ART[logs].source} style={{ position: 'absolute', left: lane * 0.24, bottom: 0, width: lane * 0.72, height: lane * 0.72 * SLED_ART[logs].tall }} resizeMode="stretch" />
      </View>
      {landed > 0 && landed < 0.35 && run.jumpedAt > 0
        ? Array.from({ length: 8 }, (_, i) => {
            const a = (i / 7) * Math.PI;
            const go = landed / 0.35;
            return puff(`d${i}`, hero.x + Math.cos(a) * lane * (0.35 + go * 0.5), hero.y - Math.sin(a) * lane * 0.12 * go, lane * (0.16 + go * 0.14), 0.9 * (1 - go));
          })
        : null}
      {since < 0.75 ? <Bump since={since} x={hero.x} y={hero.y} lane={lane} h={h} /> : null}

      {got < 0.9 ? (
        <View style={{ position: 'absolute', left: hero.x - lane * 0.35, top: hero.y - lane * (2.1 + got * 0.9), opacity: Math.min(1, (0.9 - got) * 3) }}>
          <Image source={GLOW_ART} style={{ position: 'absolute', left: -lane * 0.4, top: -lane * 0.4, width: lane * 1.5, height: lane * 1.5 }} />
          <Image source={RUN_ART.gold.source} style={{ width: lane * 0.7, height: lane * 0.7 }} resizeMode="contain" />
        </View>
      ) : null}

      {items.filter((i) => i.at <= dist).map((i) => i.node)}

      {/* The third only turns up when they have caught the sled, or it would hide it. */}
      {(status === 'lost' ? [-1.2, 1.2, 0] : [-1.2, 1.2]).map((side, i) => {
        const back = chase + (i === 2 ? 0.05 : 0);
        if (back > 0.42) return null;
        const p = eye(-back, side + (heroLane - 1) * 0.7);
        const wide = lane * RUN_ART.chaser.lanes;
        const high = wide * RUN_ART.chaser.tall;
        const hop = status === 'lost' ? Math.abs(Math.sin(over * 9 + i)) * lane * 0.4 : 0;
        return (
          <View key={side} style={at(p.x, p.y - hop, Math.min(1.5, p.k), wide, high, 0.06, 1)}>
            <Shadow wide={wide * 0.6} />
            <Sheet art={RUN_ART.chaser} wide={wide} frame={Math.floor(t * 15) + i * 3} />
          </View>
        );
      })}

      {Array.from({ length: 22 }, (_, i) => {
        const deep = 0.4 + ((i * 37) % 10) / 14;
        const fall = (t * (0.24 + deep * 0.3) + i * 0.137) % 1;
        const out = (i * 0.618) % 1;
        // Flakes fly past the camera, away from the point the road runs to.
        return puff(`f${i}`, w * (0.5 + (out - 0.5) * (0.7 + fall * 1.3)), h * (fall * 1.15 - 0.08), 3 + deep * 5, 0.85);
      })}
      {status === 'won'
        ? Array.from({ length: 26 }, (_, i) => {
            const go = Math.max(0, over - (i % 5) * 0.06);
            const a = -Math.PI / 2 + ((i * 0.618) % 1 - 0.5) * 2;
            const v = h * (0.5 + ((i * 7) % 10) / 22);
            return (
              <View
                key={`k${i}`}
                style={[
                  styles.bit,
                  {
                    backgroundColor: CONFETTI[i % CONFETTI.length],
                    left: w / 2 + Math.cos(a) * v * go,
                    top: h * 0.5 + Math.sin(a) * v * go + h * 0.6 * go * go,
                    transform: [{ rotate: `${go * 500 + i * 40}deg` }],
                  },
                ]}
              />
            );
          })
        : null}
    </View>
  );
}

const CONFETTI = [colors.gold, colors.coral, colors.skyDeep, colors.white, colors.meadow];
const THING_ART = {
  rock: RUN_ART.rock,
  pine: RUN_ART.pine2,
  ice: RUN_ART.ice,
  trunk: RUN_ART.trunk,
  bar: RUN_ART.bar,
  log: RUN_ART.pickup,
  gold: RUN_ART.gold,
} satisfies Record<Exclude<Thing['kind'], 'troll'>, (typeof SLED_ART)[number]>;

/** A box of `wide` by `high` standing with its foot on x,y, and shrunk by distance from there. */
function at(x: number, y: number, k: number, wide: number, high: number, foot: number, opacity: number) {
  return {
    position: 'absolute' as const,
    left: x - wide / 2,
    top: y - high * (1 - foot),
    width: wide,
    height: high,
    opacity,
    transformOrigin: `50% ${(1 - foot) * 100}%`,
    transform: [{ scale: k }],
  };
}

type PictureProps = { art: (typeof SLED_ART)[number]; lane: number; x: number; y: number; k: number; fade: number; flip?: boolean; glow?: number; grow?: number };

function Picture({ art, lane, x, y, k, fade, flip, glow, grow = 1 }: PictureProps) {
  const wide = art.lanes * lane * grow;
  const high = wide * art.tall;
  return (
    <View style={at(x, y, k, wide, high, art.foot, fade)}>
      {glow ? <Image source={GLOW_ART} style={{ position: 'absolute', left: (wide - lane * glow) / 2, top: high * 0.42 - (lane * glow) / 2, width: lane * glow, height: lane * glow }} /> : null}
      <Still source={art.source} style={{ width: wide, height: high, transform: [{ scaleX: flip ? -1 : 1 }] }} />
    </View>
  );
}

function Still({ source, style }: { source: (typeof RUN_ART)['ice']['source']; style: ImageStyle }) {
  return <Image source={source} style={style} resizeMode="stretch" />;
}

const RoadTiles = memo(function RoadTiles({ tiles, wide, high }: { tiles: number; wide: number; high: number }) {
  // A hair higher than the step, so no line shows between two.
  return Array.from({ length: tiles }, (_, i) => (
    <Image key={i} source={ROAD_ART} style={{ position: 'absolute', left: 0, bottom: i * high, width: wide, height: high + 0.5 }} resizeMode="stretch" />
  ));
});

/** One frame of a sheet with all its frames side by side. */
function Sheet({ art, wide, frame }: { art: (typeof SLED_ART)[number]; wide: number; frame: number }) {
  const n = art.frames ?? 1;
  const high = wide * art.tall;
  return (
    <View style={{ width: wide, height: high, overflow: 'hidden' }}>
      <Image source={art.source} style={{ position: 'absolute', left: -(frame % n) * wide, top: 0, width: wide * n, height: high }} resizeMode="stretch" />
    </View>
  );
}

function Shadow({ wide }: { wide: number }) {
  return <View style={[styles.shadow, { alignSelf: 'center', bottom: 0, width: wide, height: wide * 0.26 }]} />;
}

/** The lost log tumbles off to the trolls in a burst of snow. */
function Bump({ since, x, y, lane, h }: { since: number; x: number; y: number; lane: number; h: number }) {
  const go = since / 0.75;
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const size = lane * (0.24 - go * 0.12);
        return (
          <View
            key={i}
            style={[styles.puff, { left: x + Math.cos(a) * lane * go * 1.1 - size / 2, top: y - lane * 0.5 + Math.sin(a) * lane * go * 0.9 - size / 2, width: size, height: size, borderRadius: size, opacity: 1 - go }]}
          />
        );
      })}
      <View style={{ position: 'absolute', left: x + lane * go * 0.9, top: y - lane * 0.8 - Math.sin(go * Math.PI) * lane * 0.7 + go * go * h * 0.3, transform: [{ rotate: `${go * 540}deg` }] }}>
        <CostIcon kind="wood" size={lane * 0.34} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  tip: { position: 'absolute', left: 12, right: 12, top: 10, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.gold, pointerEvents: 'none' },
  tipText: { fontFamily: fonts.displaySemi, fontSize: 16, lineHeight: 21, textAlign: 'center', color: colors.ink },
  wrap: { flex: 1, backgroundColor: '#4B6F8C' },
  hud: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, height: 42 },
  logs: { flexDirection: 'row', gap: 4 },
  golds: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  gold: { width: 26, height: 26 },
  goldN: { minWidth: 12, fontFamily: fonts.display, fontSize: 19, lineHeight: 23, color: colors.white },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  fill: { height: 10, borderRadius: 5, backgroundColor: colors.gold },
  marker: { position: 'absolute', top: -12, width: 32, height: 32, marginLeft: -16 },
  home: { width: 34, height: 38 },
  field: { flex: 1, overflow: 'hidden', backgroundColor: '#5E97CC' },
  scene: { pointerEvents: 'none' },
  ground: { position: 'absolute', left: -20, right: -20, bottom: -20, backgroundColor: GROUND },
  shadow: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(38, 52, 84, 0.3)' },
  puff: { position: 'absolute', backgroundColor: colors.white },
  bit: { position: 'absolute', width: 9, height: 13, borderRadius: 2 },
  buttons: { flexDirection: 'row', gap: 8, padding: 8 },
  button: {
    flex: 1,
    height: 66,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    borderWidth: 3,
    borderColor: colors.goldDeep,
  },
  jump: { backgroundColor: colors.gold },
  glyph: { fontSize: 24, lineHeight: 28, color: colors.ink },
  word: { fontFamily: fonts.displaySemi, fontSize: 15, lineHeight: 18, color: colors.ink },
});
