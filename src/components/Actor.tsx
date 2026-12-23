import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import {
  ACTIONS,
  ACTOR_FACE,
  ACTOR_SHEET,
  FRAME_LEFT,
  FRAME_SCALE,
  FRAME_TOP,
  SHEET_COLS,
  SHEET_ROWS,
  frameAt,
  type ActorAction,
  type ActorId,
} from '../data/actorArt';
import { DRUM_ART } from '../data/storyArt';
import { BASH_MS, type Foe } from '../game/combat';
import { monsterOf } from '../game/monsters';
import { CAMP } from '../game/world';
import { colors } from '../theme/theme';

type SpriteProps = {
  who: ActorId;
  action: ActorAction;
  size: number;
  /** 1 looks right, -1 looks left. */
  dir?: number;
  cycleMs: number;
  phase?: number;
  /** Change it to start the action again from its first frame. */
  take?: number;
};

/** An animated character, laid out in the same box its still painting would fill. */
export const Sprite = memo(function Sprite({ who, action, size, dir = 1, cycleMs, phase = 0, take = 0 }: SpriteProps) {
  const id = `${action}-${take}`;
  const [shown, setShown] = useState({ id, frame: frameAt(action, 0, cycleMs, phase) });
  useEffect(() => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      const frame = frameAt(action, Date.now() - t0, cycleMs, phase);
      setShown((s) => (s.id === id && s.frame === frame ? s : { id, frame }));
    }, Math.max(30, cycleMs / ACTIONS[action].frames / 2));
    return () => clearInterval(timer);
  }, [action, cycleMs, id, phase]);

  const frame = shown.id === id ? shown.frame : frameAt(action, 0, cycleMs, phase);
  const box = size * FRAME_SCALE;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: -FRAME_LEFT * size,
          top: -FRAME_TOP * size,
          width: box,
          height: box,
          overflow: 'hidden',
          transform: [{ scaleX: dir * ACTOR_FACE[who] }],
        }}
      >
        <Image
          source={ACTOR_SHEET[who]}
          style={{
            position: 'absolute',
            left: -frame * box,
            top: -ACTIONS[action].row * box,
            width: SHEET_COLS * box,
            height: SHEET_ROWS * box,
          }}
          resizeMode="stretch"
        />
      </View>
    </View>
  );
});

const SHOO_MS = 950;
const HURT_MS = 240;
export const IDLE_MS = 1900;
const TROLL_STEP_MS = 760;
/** The fist lands on the fifth of six frames, and the damage at the start of each bash. */
const BASH_PHASE = 4 / 6;

/** A troll, goblin or giant on the field: it stomps in, bashes, flinches when hit, and runs off when shooed. */
export function Troll({ foe, size: usual, targeted }: { foe: Foe; size: number; targeted: boolean }) {
  const { size: scale, pace } = monsterOf(foe);
  const size = usual * (foe.boss ? 1.55 : scale);
  // Small feet patter, and a giant takes its time.
  const stepMs = TROLL_STEP_MS * Math.sqrt(scale / pace);
  const [hurt] = useState(() => new Animated.Value(0));
  const [flee] = useState(() => new Animated.Value(0));
  const [dir, setDir] = useState(foe.x <= CAMP.x ? 1 : -1);
  const [gone, setGone] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastX = useRef(foe.x);
  const lastHp = useRef(foe.hp);
  const shooed = foe.hp <= 0;

  useEffect(() => {
    const dx = foe.x - lastX.current;
    if (Math.abs(dx) < 0.15) return;
    lastX.current = foe.x;
    setDir(dx > 0 ? 1 : -1);
  }, [foe.x]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const lost = foe.hp < lastHp.current;
    lastHp.current = foe.hp;
    if (!lost) return;
    hurt.setValue(1);
    Animated.timing(hurt, { toValue: 0, duration: HURT_MS, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [foe.hp, hurt]);

  useEffect(() => {
    if (!shooed) return;
    const run = Animated.timing(flee, { toValue: 1, duration: SHOO_MS, easing: Easing.in(Easing.quad), useNativeDriver: false });
    run.start(({ finished }) => finished && setGone(true));
    return () => {
      run.stop();
      flee.setValue(0);
      setGone(false);
    };
  }, [shooed, flee]);

  if (shooed && gone) return null;
  const dazed = !shooed && now < (foe.dazedUntil ?? 0);
  const bashing = !shooed && !dazed && now < foe.nextBash + 200;
  // One that has taken its wood waits by the hut, unmoving, until it is shooed.
  const waiting = !shooed && !bashing && (foe.raided || foe.still || dazed);
  const away = foe.x <= CAMP.x ? -1 : 1;
  return (
    <View
      style={{
        position: 'absolute',
        left: `${foe.x}%`,
        top: `${foe.y}%`,
        width: size,
        height: size,
        marginLeft: -size / 2,
        // The feet of all of them stand on the same line, whatever their size.
        marginTop: usual / 2 - size,
        alignItems: 'center',
        // Above walls, towers and waiting friends, so nothing in the camp can hide a troll.
        zIndex: 6,
      }}
    >
      {targeted && !shooed ? <View style={[styles.aim, { width: size * 1.1, height: size * 0.42, bottom: -size * 0.08 }]} /> : null}
      {shooed
        ? [-0.3, 0, 0.32].map((x, i) => (
            <Animated.View
              key={x}
              style={[
                styles.dust,
                {
                  left: size * (0.38 + x),
                  opacity: flee.interpolate({ inputRange: [0, 0.1 + i * 0.05, 0.75], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }),
                  transform: [
                    { translateY: flee.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.4] }) },
                    { scale: flee.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2.4] }) },
                  ],
                },
              ]}
            />
          ))
        : null}
      <Animated.View
        style={{
          opacity: flee.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: Animated.add(Animated.multiply(hurt, (-dir * 9) / scale), Animated.multiply(flee, away * size * 2.4)) },
            { translateY: hurt.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) },
            { rotate: hurt.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(-dir * 14) / scale}deg`] }) },
          ],
        }}
      >
        <View style={[styles.shadow, { width: size * 0.7, height: size * 0.2, left: size * 0.15 }]} />
        <Sprite
          who={foe.kind ?? 'troll'}
          action={bashing ? 'attack' : waiting ? 'idle' : 'walk'}
          size={size}
          dir={shooed ? away : dir}
          cycleMs={shooed ? 300 : bashing ? BASH_MS : waiting ? IDLE_MS : stepMs}
          phase={bashing ? BASH_PHASE : 0}
          take={bashing ? foe.nextBash : 0}
        />
        {foe.boss ? (
          <Image
            source={DRUM_ART}
            style={{ position: 'absolute', left: size * 0.29, top: size * (now % 480 < 240 ? 0.56 : 0.53), width: size * 0.42, height: size * 0.42 }}
            resizeMode="contain"
          />
        ) : null}
      </Animated.View>
      {dazed ? <Text style={styles.stars}>✨</Text> : null}
      {foe.hp < foe.max && !shooed ? (
        <View style={[styles.hpTrack, { width: Math.max(28, size * 0.55) }]}>
          <View
            style={[
              styles.hpFill,
              { width: `${(foe.hp / foe.max) * 100}%`, backgroundColor: foe.hp / foe.max < 0.35 ? colors.coral : colors.gold },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

/** An arrow in flight, pointing right until it is turned. */
export function Arrow() {
  return (
    <View style={styles.arrow}>
      <View style={styles.fletch} />
      <View style={styles.shaft} />
      <View style={styles.tip} />
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', bottom: 0, borderRadius: 999, backgroundColor: 'rgba(14, 44, 26, 0.34)' },
  aim: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 3,
    borderColor: colors.gold,
    backgroundColor: 'rgba(242, 193, 78, 0.28)',
  },
  dust: { position: 'absolute', bottom: 2, width: 14, height: 14, borderRadius: 7, backgroundColor: '#F1E4C6' },
  stars: { position: 'absolute', top: -14, fontSize: 18 },
  hpTrack: {
    width: 28,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(43, 58, 66, 0.28)',
    overflow: 'hidden',
    marginTop: 2,
  },
  hpFill: { height: 5, borderRadius: 3 },
  arrow: { flexDirection: 'row', alignItems: 'center' },
  fletch: { width: 8, height: 10, borderRadius: 2, backgroundColor: '#7FBF4D', borderWidth: 1.5, borderColor: '#2B180E' },
  shaft: { width: 20, height: 5, backgroundColor: '#D6A05C', borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#2B180E' },
  tip: {
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 11,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#3E4E5C',
  },
});
