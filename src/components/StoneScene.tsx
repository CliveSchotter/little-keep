import { router } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clipsAwake, getClipsReady, playClip, stopClip, wakeClips, wakeClipsOnTouch } from '../audio/clip';
import { SCENE_LEAD, STONE_VOICE } from '../data/quillVoice';
import lines from '../data/sceneLines.json';
import { STONE, STONE_SCENE as T, sceneDue } from '../game/scenes';
import { useKidsStore, useProgress } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';

/** Drawn by scripts/dragon-stone: under its moss, bare, and with the flame and the letters alight. */
const MOSSY = require('../../assets/game/story/stone-moss.webp') as ImageSourcePropType;
const BARE = require('../../assets/game/story/stone-clean.webp') as ImageSourcePropType;
export const STONE_ART = require('../../assets/game/story/stone-lit.webp') as ImageSourcePropType;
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
const CLOSE_FILL = 0.62;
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
  const near = { x: box.width / 2, y: box.height * 0.4 };
  const mid = { x: box.width / 2, y: box.height * 0.46 };
  const gateAt = { x: box.width / 2, y: box.height * 0.5 };
  // Each shot: when, how big, and which point of the field is shown where on the screen.
  const shots: { at: number; zoom: number; look: { x: number; y: number }; put: { x: number; y: number } }[] = [
    { at: 0, zoom: 1, look: stone, put: stone },
    { at: T.rise[0], zoom: 1.15, look: stone, put: stone },
    { at: T.close[0], zoom: 1.5, look: stone, put: stone },
    { at: T.close[1], zoom: close, look: stone, put: near },
    { at: T.wide[0], zoom: close * 1.06, look: stone, put: near },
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
type StoneProps = { at: { x: number; y: number }; worldW: number; worldH: number; scale: number; rising: boolean };

/** The dragon stone on the field. While its scene plays it comes up out of the ground, loses its moss and lights up. */
export const DragonStone = memo(function DragonStone({ at, worldW, worldH, scale, rising }: StoneProps) {
  const w = Math.round((worldW * STONE.w * scale) / 100);
  const h = Math.round((worldH * STONE.h * scale) / 100);
  const size = { width: w, height: h };
  return (
    <View
      style={{
        position: 'absolute',
        left: `${at.x}%`,
        top: `${at.y}%`,
        width: 0,
        height: 0,
      }}
      accessible
      accessibilityLabel="The dragon stone"
    >
      <View
        style={[
          styles.foot,
          {
            width: w * 1.25,
            height: w * 0.3,
            marginLeft: -w * 0.625,
            marginTop: -w * 0.17,
          },
        ]}
      />
      {/* Cut off at the ground, so the stone comes up out of it. */}
      <View
        style={{
          position: 'absolute',
          left: -w / 2,
          top: -h,
          ...size,
          overflow: 'hidden',
        }}
      >
        {rising ? (
          <Animated.View
            style={{
              transform: [
                {
                  translateY: over([
                    [T.rise[0], h],
                    [T.rise[1], 0],
                  ]),
                },
              ],
            }}
          >
            <Image source={BARE} style={size} />
            <Animated.View
              style={[
                styles.lit,
                {
                  height: h,
                  width: over([
                    [T.light[0], 0],
                    [T.light[1], w],
                  ]),
                },
              ]}
            >
              <Image source={STONE_ART} style={size} />
            </Animated.View>
            <Animated.Image
              source={MOSSY}
              style={[
                styles.layer,
                size,
                {
                  opacity: over([
                    [T.moss[0], 1],
                    [T.moss[1], 0],
                  ]),
                },
              ]}
            />
          </Animated.View>
        ) : (
          <Image source={STONE_ART} style={size} />
        )}
      </View>
    </View>
  );
});

/** Where the eight bits of moss start, across the stone and up it, as shares of its size. */
const MOSS_BITS = [0.08, 0.2, 0.34, 0.47, 0.58, 0.7, 0.83, 0.94].map((x, i) => ({ x, y: 0.25 + (i % 3) * 0.2, late: i * 0.09 }));
/** A traveller's steps away from the gate, as steps to the side and down, in % of the world. */
const STEPS = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: (i % 2 ? 0.35 : -0.35) - 1 - i * 0.5,
  y: 0.6 + i * 0.95,
}));

/** Everything that is only there while the scene plays: dust, falling moss, the light, and the lantern left at the gate. */
export const StoneSceneField = memo(function StoneSceneField({ at, worldW, worldH, scale, gate }: { at: { x: number; y: number }; worldW: number; worldH: number; scale: number; gate: { x: number; y: number } }) {
  const w = (worldW * STONE.w * scale) / 100;
  const h = (worldH * STONE.h * scale) / 100;
  const ring = worldW * 0.5;
  const dusk = over([
    [T.dusk - 0.01, 0],
    [T.dusk, 1],
  ]);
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
          const from = T.wide[0] + 0.4 + i * 0.7;
          return (
            <Animated.View
              key={`ring-${i}`}
              style={[
                styles.ring,
                {
                  width: ring,
                  height: ring * 0.62,
                  marginLeft: -ring / 2,
                  marginTop: -ring * 0.31 - h * 0.3,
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
            marginTop: -h * 0.5 - w * 1.5,
            opacity: over([
              [T.light[0], 0],
              [T.light[1], 0.75],
              [T.dusk - 0.01, 0.6],
              [T.dusk, 0],
            ]),
          }}
        />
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
        {MOSS_BITS.map((bit, i) => {
          const from = T.moss[0] + bit.late;
          const fall = h * (1 - bit.y);
          return (
            <Animated.View
              key={`moss-${i}`}
              style={[
                styles.moss,
                {
                  marginLeft: (bit.x - 0.5) * w - 4,
                  marginTop: -h * (1 - bit.y),
                },
                {
                  opacity: over([
                    [from, 0],
                    [from + 0.05, 1],
                    [from + 0.8, 1],
                    [from + 0.95, 0],
                  ]),
                  transform: [
                    {
                      translateY: over([
                        [from, 0],
                        [from + 0.4, fall * 0.3],
                        [from + 0.9, fall],
                      ]),
                    },
                  ],
                },
              ]}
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
    timers.current = [T.line1[0], T.line2[0]].map((at, i) =>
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
      stopClip();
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
        <Text style={styles.nameText}>Dragonhold</Text>
        <Text style={styles.nameSub}>★ Level 4 complete ★</Text>
      </Animated.View>

      {([T.line1, T.line2] as const).map(([from, to], i) => (
        <Animated.View
          key={i}
          style={[
            styles.words,
            {
              bottom: insets.bottom + 96,
              opacity: during(from - 0.2, to + 0.3),
            },
          ]}
        >
          <Text style={styles.who}>Old Quill</Text>
          <Text style={styles.line}>{Object.values(lines)[i]}</Text>
        </Animated.View>
      ))}

      <Animated.View style={[StyleSheet.absoluteFill, styles.black, { opacity: dip }]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.black, { opacity: curtain }]} />

      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="Skip the scene" />
      <View style={[styles.top, { top: insets.top + 10 }]}>
        <Pressable
          onPress={() => {
            if (sound) stopClip();
            toggleSound();
          }}
          style={styles.chip}
          accessibilityRole="switch"
          accessibilityState={{ checked: sound }}
          accessibilityLabel="Old Quill's voice"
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
  foot: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(60, 40, 20, 0.35)',
  },
  layer: { position: 'absolute', left: 0, top: 0 },
  lit: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  ring: { position: 'absolute', borderWidth: 5, borderColor: '#FFD95A' },
  moss: {
    position: 'absolute',
    width: 8,
    height: 6,
    borderRadius: 4,
    backgroundColor: '#6FA84A',
  },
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
  bar: { position: 'absolute', left: 0, right: 0, backgroundColor: '#0D1512' },
  confetti: {
    position: 'absolute',
    top: 0,
    width: 9,
    height: 14,
    borderRadius: 2,
  },
  name: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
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
