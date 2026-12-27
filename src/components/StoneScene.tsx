import { router } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Easing, Image, type ImageSourcePropType, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clipsAwake, getClipsReady, playClip, stopClip, wakeClips, wakeClipsOnTouch } from '../audio/clip';
import { playSound, stopSounds } from '../audio/effects';
import { SCENE_LEAD, STONE_VOICE } from '../data/quillVoice';
import lines from '../data/sceneLines.json';
import type { HeroId } from '../data/types';
import { STONE, SWORD, STONE_SCENE as T, sceneDue } from '../game/scenes';
import { swordInHand } from '../game/sword';
import { useKidsStore, useProgress } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { IDLE_MS, Sprite } from './Actor';
import { BigButton } from './BigButton';

/** Drawn by scripts/build-dragon-stone.py with one camera: the boulder dull and alight, and the sword that stands in it. */
const ASLEEP = require('../../assets/game/story/stone-asleep.webp') as ImageSourcePropType;
const AWAKE = require('../../assets/game/story/stone-awake.webp') as ImageSourcePropType;
const BLADE = require('../../assets/game/story/sword.webp') as ImageSourcePropType;
const BLADE_LIT = require('../../assets/game/story/sword-glow.webp') as ImageSourcePropType;
const DUST = require('../../assets/game/story/dirt.webp') as ImageSourcePropType;
const GLOW = require('../../assets/game/run/glow.webp') as ImageSourcePropType;
const LANTERN = require('../../assets/game/story/dragon-lantern.webp') as ImageSourcePropType;

/** Seconds into the scene. The field and the cover above it both read it, so they stay in step. */
const clock = new Animated.Value(0);

type Key = [at: number, value: number];
/** A value that moves through `keys` as the scene plays, and holds before the first and after the last. */
function over(keys: Key[]) {
  return clock.interpolate({
    inputRange: keys.map((k) => k[0]),
    outputRange: keys.map((k) => k[1]),
    extrapolate: 'clamp',
  });
}
/** 1 between the two times, with a short fade at each end. */
const during = (from: number, to: number, fade = 0.3) =>
  over([
    [from, 0],
    [from + fade, 1],
    [to - fade, 1],
    [to, 0],
  ]);

/** How close the view goes to the stone, as a share of the screen's width that the stone fills. */
const CLOSE_FILL = 0.74;
/** How much of the picture's height lies under the point it stands on: the near edge of its patch of ground. */
const FOOT = 0.09;
/** How high the freed sword hangs over the stone, as a share of the picture's height. */
const HANG = 0.2;
/** The ground shakes until the stone is up. One step every 80 ms, left and right in turn. */
const SHAKE: Key[] = Array.from({ length: Math.round(T.rise[1] / 0.08) + 2 }, (_, i) => {
  const at = i * 0.08;
  const strength = Math.min(1, at / 0.4) * Math.min(1, Math.max(0, (T.rise[1] - at) / 0.6));
  return [at, (i % 2 ? 3 : -3) * strength];
});

/** How big the gate is shown at dusk. */
const DUSK_ZOOM = 1.9;

/**
 * Moves the whole field for the scene. `stone` is the middle of the stone and `gate` the south gate as the field shows
 * them before the scene, and `pivot` the middle of the world, all in px of the field's box.
 * `camp` is the hut and Old Quill. The view closes in on the stone, comes back to the camp, and ends close to the gate at dusk.
 */
export function stoneShot(
  stone: { x: number; y: number },
  gate: { x: number; y: number },
  camp: { x: number; y: number },
  stonePx: number,
  box: { width: number; height: number },
  pivot: { x: number; y: number },
  /** How big the stone is drawn. A small one is brought closer. */
  scale = 1
) {
  const close = Math.min(4.2 / scale, (box.width * CLOSE_FILL) / Math.max(1, stonePx));
  const near = { x: box.width / 2, y: box.height * 0.5 };
  const withHero = { x: box.width * 0.36, y: box.height * 0.5 };
  const mid = { x: box.width / 2, y: box.height * 0.46 };
  const gateAt = { x: box.width / 2, y: box.height * 0.5 };
  // Each shot: when, how big, and which point of the field is shown where on the screen.
  const shots: { at: number; zoom: number; look: { x: number; y: number }; put: { x: number; y: number } }[] = [
    { at: 0, zoom: 1, look: stone, put: stone },
    { at: T.rise[0], zoom: 1.15, look: stone, put: stone },
    { at: T.close[0], zoom: 1.5, look: stone, put: stone },
    { at: T.close[1], zoom: close, look: stone, put: near },
    // The view draws back a little and to the side, so the hero who gets the sword is in it.
    { at: T.take[0] - 1.1, zoom: close * 1.03, look: stone, put: near },
    { at: T.take[0] - 0.2, zoom: close * 0.8, look: stone, put: withHero },
    { at: T.wide[0], zoom: close * 0.82, look: stone, put: withHero },
    { at: T.wide[1], zoom: 1, look: camp, put: mid },
    { at: T.dusk - 0.01, zoom: 1, look: camp, put: mid },
    { at: T.dusk, zoom: DUSK_ZOOM, look: gate, put: gateAt },
    { at: T.end, zoom: DUSK_ZOOM * 1.08, look: gate, put: gateAt },
  ];
  // The world grows about its own middle, so a point moves away from the middle as it does.
  const slide = (axis: 'x' | 'y') => over(shots.map((s) => [s.at, s.put[axis] - pivot[axis] - (s.look[axis] - pivot[axis]) * s.zoom]));
  return {
    transform: [{ translateX: Animated.add(slide('x'), over(SHAKE)) }, { translateY: slide('y') }, { scale: over(shots.map((s) => [s.at, s.zoom])) }],
  };
}

/** `scale` is how big things on the field are drawn. */
type StoneProps = { at: { x: number; y: number }; worldW: number; worldH: number; scale: number; rising: boolean; pulled?: boolean };

/** The sword trembles in the stone before it comes free. One step every 60 ms. */
const TREMBLE: Key[] = Array.from({ length: 22 }, (_, i) => [T.pull[0] + i * 0.06, i === 21 ? 0 : (i % 2 ? 1 : -1) * (0.4 + i / 20)]);

/**
 * The dragon stone on the field, the keeper's sword in it until it is `pulled`. While its scene plays it comes up out of the
 * ground, the sword rises out of it and blazes, and the carving lights up. `StoneSceneField` then takes the sword to the hero.
 */
export const DragonStone = memo(function DragonStone({ at, worldW, worldH, scale, rising, pulled = false }: StoneProps) {
  const w = Math.round((worldW * STONE.w * scale) / 100);
  const h = Math.round((worldH * STONE.h * scale) / 100);
  const size = { width: w, height: h };
  const blade = { width: w * SWORD.w, height: h * SWORD.h };
  /** Up by this much and the point of the blade is out of the slit. */
  const free = (SWORD.h - SWORD.slit) * h;
  return (
    <View style={{ position: 'absolute', left: `${at.x}%`, top: `${at.y}%`, width: 0, height: 0 }} accessible accessibilityLabel="The dragon stone">
      {/* Cut off at the ground, so the stone comes up out of it. As high again above it, for the sword. */}
      <View style={{ position: 'absolute', left: -w / 2, top: -2 * h + h * FOOT, width: w, height: 2 * h, overflow: 'hidden' }}>
        <Animated.View
          style={[
            styles.layer,
            { top: h },
            size,
            rising && {
              transform: [
                {
                  translateY: over([
                    [T.rise[0], h],
                    [T.rise[1], 0],
                  ]),
                },
              ],
            },
          ]}
        >
          <Image source={rising ? ASLEEP : AWAKE} style={size} />
          {rising ? (
            <Animated.Image
              source={AWAKE}
              style={[
                styles.layer,
                size,
                {
                  opacity: over([
                    [T.flash - 0.05, 0],
                    [T.flash + 0.2, 1],
                  ]),
                },
              ]}
            />
          ) : null}
          {/* The sword. Below the slit it is inside the stone, so it is cut off there. */}
          <View style={{ position: 'absolute', left: 0, top: -h, width: w, height: h + h * SWORD.slit, overflow: 'hidden' }}>
            <Animated.View
              style={[
                styles.layer,
                { left: w * SWORD.x, top: h },
                blade,
                !rising && pulled && { opacity: 0 },
                rising && {
                  // From here on the sword that flies to the hero is shown instead.
                  opacity: over([
                    [T.take[0] - 0.01, 1],
                    [T.take[0], 0],
                  ]),
                  transform: [
                    {
                      translateY: over([
                        [T.pull[0], 0],
                        [T.pull[0] + 1.1, -free * 0.16],
                        [T.pull[1], -free],
                        [T.raise[1], -free - h * HANG],
                        [(T.raise[1] + T.take[0]) / 2, -free - h * (HANG - 0.03)],
                        [T.take[0], -free - h * HANG],
                      ]),
                    },
                    { translateX: Animated.multiply(over(TREMBLE), Math.max(1, w / 60)) },
                  ],
                },
              ]}
            >
              <Image source={BLADE} style={blade} />
              {rising ? (
                <Animated.Image
                  source={BLADE_LIT}
                  style={[
                    styles.layer,
                    blade,
                    {
                      opacity: over([
                        [T.pull[0], 0],
                        [T.pull[1] - 0.2, 0.55],
                        [T.flash, 1],
                      ]),
                    },
                  ]}
                />
              ) : null}
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </View>
  );
});

/** Sparks that fly from the sword when it comes free: which way, and how far, as a share of the stone's width. */
const SPARKS = Array.from({ length: 12 }, (_, i) => ({ turn: (i / 12) * Math.PI * 2 + 0.2, far: 0.7 + (i % 3) * 0.3, late: (i % 4) * 0.05 }));
/** A traveller's steps away from the gate, as steps to the side and down, in % of the world. */
const STEPS = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: (i % 2 ? 0.35 : -0.35) - 1 - i * 0.5,
  y: 0.6 + i * 0.95,
}));

/** Everything that is only there while the scene plays: dust, the sword's light, and the lantern left at the gate. */
type FieldProps = {
  at: { x: number; y: number };
  worldW: number;
  worldH: number;
  scale: number;
  gate: { x: number; y: number };
  /** Where the hero stands and watches, in % of the world, and the side of their box in px. They look left, at the stone. */
  hero: { who: HeroId; x: number; y: number; px: number };
};

/** The hero who watches, and has the sword in their hand from the moment it reaches them. They look left, at the stone. */
export const SceneHero = memo(function SceneHero({ who, size }: { who: HeroId; size: number }) {
  const has = over([
    [T.take[1] - 0.01, 0],
    [T.take[1], 1],
  ]);
  return (
    <>
      <Animated.View style={{ opacity: Animated.subtract(1, has) }}>
        <Sprite who={who} action="idle" size={size} dir={-1} cycleMs={IDLE_MS} />
      </Animated.View>
      <Animated.View style={[styles.layer, { opacity: has }]}>
        <Sprite who={who} action="idle" size={size} dir={-1} cycleMs={IDLE_MS} sword />
      </Animated.View>
    </>
  );
});

export const StoneSceneField = memo(function StoneSceneField({ at, worldW, worldH, scale, gate, hero }: FieldProps) {
  const w = (worldW * STONE.w * scale) / 100;
  const h = (worldH * STONE.h * scale) / 100;
  const ring = worldW * 0.5;
  /** The slit, and where the freed sword's guard hangs, above the point the stone stands on. */
  const slit = -h * (1 - FOOT - SWORD.slit);
  const held = slit - h * (SWORD.slit + HANG - 0.1);
  const dusk = over([
    [T.dusk - 0.01, 0],
    [T.dusk, 1],
  ]);
  // The freed sword, from where it hangs over the stone to the hero's hand: the middle of its picture, from the stone's foot.
  const blade = { width: w * SWORD.w, height: h * SWORD.h };
  const from = { x: -w / 2 + w * (SWORD.x + SWORD.w / 2), y: -h * (1 - FOOT) - (SWORD.h - SWORD.slit) * h - h * HANG + blade.height / 2 };
  const hand = swordInHand(hero.who, -1);
  const to = {
    x: ((hero.x - at.x) / 100) * worldW + hero.px * (hand.x - 0.5),
    y: ((hero.y - at.y) / 100) * worldH + hero.px * (hand.y - 0.5),
  };
  const small = (hero.px * hand.h) / blade.height;
  const fly = (a: number, b: number, lift = 0): Key[] => [
    [T.take[0], a],
    [(T.take[0] + T.take[1]) / 2, (a + b) / 2 - lift],
    [T.take[1], b],
  ];
  return (
    <>
      <View
        style={{
          position: 'absolute',
          left: `${at.x}%`,
          top: `${at.y}%`,
          width: 0,
          height: 0,
        }}
      >
        {[0, 1, 2].map((i) => {
          const from = T.flash + 0.1 + i * 0.55;
          return (
            <Animated.View
              key={`ring-${i}`}
              style={[
                styles.ring,
                {
                  width: ring,
                  height: ring * 0.62,
                  marginLeft: -ring / 2,
                  marginTop: -ring * 0.31 - h * 0.35,
                  borderRadius: ring,
                },
                {
                  opacity: over([
                    [from, 0],
                    [from + 0.2, 0.9],
                    [from + 2.4, 0],
                  ]),
                  transform: [
                    {
                      scale: over([
                        [from, 0.05],
                        [from + 2.4, 1],
                      ]),
                    },
                  ],
                },
              ]}
            />
          );
        })}
        <Animated.Image
          source={GLOW}
          style={{
            position: 'absolute',
            width: w * 3,
            height: w * 3,
            marginLeft: -w * 1.5,
            marginTop: held - w * 1.5,
            opacity: over([
              [T.pull[0], 0],
              [T.pull[1], 0.35],
              [T.flash + 0.1, 0.6],
              [T.take[0], 0.5],
              [T.take[1], 0.3],
              [T.dusk - 0.01, 0.3],
              [T.dusk, 0],
            ]),
          }}
        />
        {/* A shaft of light, from the slit up out of the picture. */}
        <Animated.View
          style={{
            position: 'absolute',
            width: w * 0.8,
            height: h * 3,
            marginLeft: -w * 0.4,
            marginTop: slit - h * 3,
            opacity: over([
              [T.flash - 0.3, 0],
              [T.flash, 1],
              [T.take[0], 0.85],
              [T.take[0] + 0.6, 0],
            ]),
            transform: [
              {
                scaleX: over([
                  [T.flash - 0.3, 0.15],
                  [T.flash + 0.25, 1],
                ]),
              },
            ],
          }}
        >
          <LinearGradient
            colors={['rgba(255, 240, 170, 0)', 'rgba(255, 244, 190, 0.45)', 'rgba(255, 240, 170, 0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        {SPARKS.map((spark, i) => {
          const from = T.flash + spark.late;
          const far = w * spark.far;
          return (
            <Animated.View
              key={`spark-${i}`}
              style={[
                styles.spark,
                { marginTop: held },
                {
                  opacity: over([
                    [from, 0],
                    [from + 0.05, 1],
                    [from + 0.9, 1],
                    [from + 1.3, 0],
                  ]),
                  transform: [
                    {
                      translateX: over([
                        [from, 0],
                        [from + 1.3, Math.cos(spark.turn) * far],
                      ]),
                    },
                    {
                      translateY: over([
                        [from, 0],
                        [from + 0.6, Math.sin(spark.turn) * far * 0.6 - h * 0.1],
                        [from + 1.3, Math.sin(spark.turn) * far + h * 0.12],
                      ]),
                    },
                    { rotate: '45deg' },
                  ],
                },
              ]}
            />
          );
        })}
        <Animated.View
          style={[
            styles.layer,
            blade,
            { marginLeft: -blade.width / 2, marginTop: -blade.height / 2 },
            {
              opacity: over([
                [T.take[0] - 0.01, 0],
                [T.take[0], 1],
                // The hero holds it now, and its light dies down.
                [T.take[1], 1],
                [T.take[1] + 0.8, 0],
              ]),
              transform: [
                { translateX: over(fly(from.x, to.x)) },
                { translateY: over(fly(from.y, to.y, h * 0.25)) },
                { scale: over(fly(1, small)) },
                { rotate: clock.interpolate({ inputRange: [T.take[0], T.take[1]], outputRange: ['0deg', `${360 + hand.turn}deg`], extrapolate: 'clamp' }) },
              ],
            },
          ]}
        >
          <Image source={BLADE} style={blade} />
          <Image source={BLADE_LIT} style={[styles.layer, blade]} />
        </Animated.View>
        {[-1, 0, 1].map((i) => {
          const beat = 1.1;
          const keys: Key[] = [];
          for (let at = 0.3 + (i + 1) * 0.35; at < T.rise[1]; at += beat) keys.push([at, 0], [at + 0.01, 1], [at + beat - 0.01, 0]);
          const up: Key[] = keys.map(([at], k) => [at, k % 3 === 2 ? -h * 0.2 : 0]);
          return (
            <Animated.Image
              key={`dust-${i}`}
              source={DUST}
              style={{
                position: 'absolute',
                width: w,
                height: w,
                marginLeft: -w / 2 + i * w * 0.55,
                marginTop: -w * 0.7,
                opacity: Animated.multiply(over(keys), 0.8),
                transform: [{ translateY: over(up) }],
              }}
            />
          );
        })}
      </View>
      <Animated.View
        style={{
          position: 'absolute',
          left: `${gate.x + 0.6}%`,
          top: `${gate.y + 4}%`,
          width: 0,
          height: 0,
          zIndex: 40,
          opacity: dusk,
        }}
      >
        <Image source={GLOW} style={{ position: 'absolute', width: w * 2.4, height: w * 2.4, marginLeft: -w * 1.2, marginTop: -w * 1.5, opacity: 0.55 }} />
        <Image source={LANTERN} style={{ position: 'absolute', width: w * 1.2, height: w * 1.2, marginLeft: -w * 0.6, marginTop: -w }} resizeMode="contain" />
        {STEPS.map((step, i) => (
          <Animated.View
            key={`step-${i}`}
            style={[
              styles.step,
              {
                marginLeft: (step.x / 100) * worldW - 3,
                marginTop: (step.y / 100) * worldH,
              },
              {
                opacity: over([
                  [T.dusk + 0.6 + i * 0.2, 0],
                  [T.dusk + 0.7 + i * 0.2, 0.7],
                ]),
              },
            ]}
          />
        ))}
      </Animated.View>
    </>
  );
});

const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37) % 100}%` as const,
  color: [colors.gold, colors.coral, colors.sky, colors.white, colors.lilac, colors.meadow][i % 6],
  from: T.name[0] + (i % 6) * 0.22,
  turn: `${i * 40}deg`,
}));
const FADE_MS = 260;

/** Starts the scene when its map is won, and lays the bars, Old Quill's words and the name over the field while it plays. */
export function StoneSceneCover() {
  const insets = useSafeAreaInsets();
  const scene = useKidsStore((s) => s.scene);
  const sound = useKidsStore((s) => s.sound);
  const toggleSound = useKidsStore((s) => s.toggleSound);
  const started = useKidsStore((s) => s.started);
  const playing = useKidsStore((s) => s.playing);
  const sceneSeenAt = useKidsStore((s) => s.sceneSeenAt);
  const progress = useProgress();
  const due = sceneDue({ ...progress, started, playing, scene, sceneSeenAt });
  const [height, setHeight] = useState(0);
  const [curtain] = useState(() => new Animated.Value(0));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const closing = useRef(false);
  /** The browser would keep Old Quill silent, so the scene waits for a tap. */
  const [held, setHeld] = useState(false);

  useEffect(() => {
    getClipsReady(STONE_VOICE);
    wakeClipsOnTouch();
    // For looking at the scene without playing up to it: /home?scene=stone in a browser.
    if (Platform.OS !== 'web' || new URLSearchParams(window.location.search).get('scene') !== 'stone') return;
    const play = () => useKidsStore.getState().started && useKidsStore.getState().playScene('stone');
    if (useKidsStore.persist.hasHydrated()) play();
    return useKidsStore.persist.onFinishHydration(play);
  }, []);

  // A moment to see what finished the map, as the story card leaves.
  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => useKidsStore.getState().playScene(due), 700);
    return () => clearTimeout(t);
  }, [due]);

  useEffect(() => {
    if (scene !== 'stone') return;
    closing.current = false;
    router.navigate('/home');
    clock.setValue(0);
    if (useKidsStore.getState().sound && !clipsAwake()) {
      setHeld(true);
      return;
    }
    curtain.setValue(1);
    Animated.timing(curtain, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: false,
    }).start();
    const run = Animated.timing(clock, {
      toValue: T.end,
      duration: T.end * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    run.start(({ finished }) => finished && useKidsStore.getState().endScene());
    const noises = (
      [
        [T.rumble, 'stoneRumble'],
        [T.pull[0] + 0.9, 'stoneRing'],
        [T.flash, 'stoneFanfare'],
      ] as const
    ).map(([at, name]) => setTimeout(() => useKidsStore.getState().sound && playSound(name), at * 1000));
    timers.current = [T.line1[0], T.line2[0], T.line3[0]].map((at, i) =>
      setTimeout(
        () => {
          if (!useKidsStore.getState().sound) return;
          // The browser took back its yes, so begin again behind the button.
          if (i === 0 && !clipsAwake()) setHeld(true);
          else playClip(STONE_VOICE[i]);
        },
        (at - SCENE_LEAD) * 1000
      )
    );
    return () => {
      run.stop();
      timers.current.forEach(clearTimeout);
      noises.forEach(clearTimeout);
      stopClip();
      stopSounds();
      clock.setValue(0);
    };
  }, [scene, curtain, held]);

  if (scene !== 'stone') return null;

  if (held) {
    return (
      <View style={[styles.cover, styles.wait]} accessibilityViewIsModal>
        <BigButton
          label="▶ Watch the scene"
          onPress={() => {
            wakeClips();
            setHeld(false);
          }}
        />
      </View>
    );
  }

  /** A tap skips: a quick curtain, and the story card or the game is behind it. */
  const skip = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(curtain, {
      toValue: 1,
      duration: FADE_MS,
      useNativeDriver: false,
    }).start(() => useKidsStore.getState().endScene());
  };
  const bar = over([
    [T.rise[0] - 0.4, 0],
    [T.rise[0] + 0.3, 1],
    [T.end - 1.4, 1],
    [T.end - 0.8, 0],
  ]);
  const dip = over([
    [T.dusk - 0.35, 0],
    [T.dusk, 1],
    [T.dusk + 0.4, 0],
    [T.end - 0.3, 0],
    [T.end, 1],
  ]);

  return (
    <View style={styles.cover} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} accessibilityViewIsModal>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.dusk,
          {
            opacity: over([
              [T.dusk - 0.01, 0],
              [T.dusk, 0.42],
            ]),
          },
        ]}
      />
      <Animated.View style={[styles.bar, { top: 0, height: insets.top + 58, opacity: bar }]} />
      <Animated.View style={[styles.bar, { bottom: 0, height: insets.bottom + 78, opacity: bar }]} />

      {CONFETTI.map((bit, i) => (
        <Animated.View
          key={i}
          style={[
            styles.confetti,
            { left: bit.left, backgroundColor: bit.color },
            {
              opacity: during(bit.from, T.name[1] + 0.4, 0.1),
              transform: [
                {
                  translateY: over([
                    [bit.from, -20],
                    [T.name[1] + 0.4, height],
                  ]),
                },
                { rotate: bit.turn },
              ],
            },
          ]}
        />
      ))}

      <Animated.View
        style={[
          styles.name,
          {
            top: insets.top + 86,
            opacity: during(T.name[0], T.name[1]),
            transform: [
              {
                scale: over([
                  [T.name[0], 0.8],
                  [T.name[0] + 0.7, 1],
                ]),
              },
            ],
          },
        ]}
      >
        <Image source={BLADE_LIT} style={styles.nameBlade} resizeMode="contain" />
        <Text style={styles.nameText}>Dragonhold</Text>
        <Text style={styles.nameSub}>★ Level 4 complete ★</Text>
      </Animated.View>

      {([T.line1, T.line2, T.line3] as const).map(([from, to], i) => (
        <Animated.View
          key={i}
          style={[
            styles.words,
            {
              bottom: insets.bottom + 96,
              opacity: during(from - 0.2, to),
            },
          ]}
        >
          <Text style={styles.who}>Old Quill</Text>
          <Text style={styles.line}>{Object.values(lines)[i]}</Text>
        </Animated.View>
      ))}

      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.flash,
          {
            opacity: over([
              [T.flash - 0.1, 0],
              [T.flash, 0.8],
              [T.flash + 0.5, 0],
            ]),
          },
        ]}
      />
      <Animated.View style={[StyleSheet.absoluteFill, styles.black, { opacity: dip }]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.black, { opacity: curtain }]} />

      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="Skip the scene" />
      <View style={[styles.top, { top: insets.top + 10 }]}>
        <Pressable
          onPress={() => {
            if (sound) {
              stopClip();
              stopSounds();
            }
            toggleSound();
          }}
          style={styles.chip}
          accessibilityRole="switch"
          accessibilityState={{ checked: sound }}
          accessibilityLabel="Sound"
        >
          <Text style={styles.chipText}>{sound ? '🔊' : '🔇'}</Text>
        </Pressable>
        <View style={styles.chip} pointerEvents="none">
          <Text style={styles.chipText}>Tap to skip</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', borderWidth: 5, borderColor: '#FFD95A' },
  spark: { position: 'absolute', width: 7, height: 7, marginLeft: -3, borderRadius: 1.5, backgroundColor: '#FFE27A' },
  step: {
    position: 'absolute',
    width: 7,
    height: 11,
    borderRadius: 4,
    backgroundColor: '#F1E3B8',
  },
  cover: { ...StyleSheet.absoluteFill, zIndex: 70, overflow: 'hidden' },
  wait: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(13, 21, 18, 0.6)' },
  dusk: { backgroundColor: '#3B2C66', pointerEvents: 'none' },
  black: { backgroundColor: '#0D1512', pointerEvents: 'none' },
  flash: { backgroundColor: '#FFF8DC', pointerEvents: 'none' },
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: '#0D1512' },
  confetti: {
    position: 'absolute',
    top: 0,
    width: 9,
    height: 14,
    borderRadius: 2,
  },
  name: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  nameBlade: { position: 'absolute', top: -46, width: 120, height: 190, opacity: 0.9 },
  nameText: {
    fontFamily: fonts.display,
    fontSize: 54,
    lineHeight: 60,
    color: '#FFE08A',
    textShadowColor: '#7A4A08',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },
  nameSub: {
    fontFamily: fonts.displaySemi,
    fontSize: 17,
    color: colors.cream,
    textShadowColor: colors.ink,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  words: {
    position: 'absolute',
    left: 16,
    right: 16,
    maxWidth: 440,
    alignSelf: 'center',
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  who: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.goldInk },
  line: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  top: { position: 'absolute', right: 12, flexDirection: 'row', gap: 8 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 18,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(13, 21, 18, 0.6)',
  },
  chipText: { fontFamily: fonts.displayMed, fontSize: 14, color: colors.white },
});
