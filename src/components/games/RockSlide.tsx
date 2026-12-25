import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { SlideRules } from '../../data/miniGames';
import { DRAGON_BLOCK_ART, ROCK_ART } from '../../data/questArt';
import type { Luck } from '../../game/luck';
import { isFree, readPile, roomFor, SIDE, slide, solvePile, type Pile } from '../../game/rockSlide';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { BigButton } from '../BigButton';

/** Between two hints, so they help without playing the game. */
const HINT_MS = 8000;

type Props = { rules: SlideRules; luck: Luck; onWin: () => void };

export function RockSlide({ rules, luck, onWin }: Props) {
  const [start] = useState<Pile>(() => {
    const from = luck === 'twist' ? rules.hardPiles : rules.piles;
    return readPile(from[Math.floor(Math.random() * from.length)]);
  });
  const [pile, setPile] = useState(start);
  const [slides, setSlides] = useState(0);
  const [smashes, setSmashes] = useState(rules.luck[luck]);
  const [smashing, setSmashing] = useState(false);
  const [resting, setResting] = useState(false);
  const [hinted, setHinted] = useState(-1);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const size = Math.floor(Math.min((box.w - 40) / SIDE, (box.h - 40) / (SIDE + 0.6), 74));
  const freed = isFree(pile);
  const tip = smashing ? 'Tap the rock to smash.' : freed ? 'It is free!' : slides ? `Get the dragon out at the top!  Slides: ${slides}` : 'Drag the rocks away. The dragon goes out at the top!';

  const [out] = useState(() => new Animated.Value(0));
  const won = useRef(onWin);
  useEffect(() => {
    won.current = onWin;
  });
  useEffect(() => {
    if (!freed) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const leave = Animated.timing(out, { toValue: 1, duration: 900, delay: 250, easing: Easing.in(Easing.quad), useNativeDriver: false });
    leave.start(({ finished }) => finished && won.current());
    return () => leave.stop();
  }, [freed, out]);

  useEffect(() => {
    if (!resting) return;
    const t = setTimeout(() => setResting(false), HINT_MS);
    return () => clearTimeout(t);
  }, [resting]);

  const move = (rock: number, by: number) => {
    if (!by || freed) return;
    Haptics.selectionAsync().catch(() => undefined);
    setHinted(-1);
    setPile((p) => slide(p, { rock, by }));
    setSlides((n) => n + 1);
  };
  const hint = () => {
    const next = freed ? null : solvePile(pile)?.[0];
    if (!next) return;
    move(next.rock, next.by);
    setHinted(next.rock);
    setResting(true);
  };
  const smash = (rock: number) => {
    if (!smashing || rock === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
    setPile((p) => p.filter((_, i) => i !== rock));
    setHinted(-1);
    setSmashes((n) => n - 1);
    setSmashing(false);
  };

  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <Text style={styles.says} accessibilityLiveRegion="polite">{tip}</Text>
      <View style={styles.space} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {size > 0 ? (
          <View style={[styles.pit, { width: size * SIDE + 20, height: size * SIDE + 20 }]}>
            {/* The way out, above the dragon stone. */}
            <View style={[styles.gap, { left: pile[0].x * size, width: size }]}>
              <Text style={styles.arrow}>▲</Text>
            </View>
            <View style={{ width: size * SIDE, height: size * SIDE }}>
              {Array.from({ length: SIDE * SIDE }, (_, i) => (
                <View key={i} style={[styles.square, { left: (i % SIDE) * size + 2, top: Math.floor(i / SIDE) * size + 2, width: size - 4, height: size - 4 }]} />
              ))}
              {pile.map((_, i) => (
                <RockPiece
                  key={`${pile.length}-${i}`}
                  pile={pile}
                  rock={i}
                  size={size}
                  hinted={hinted === i}
                  target={smashing && i > 0}
                  out={i === 0 && freed ? out : undefined}
                  onMove={move}
                  onTap={smash}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.buttons}>
        {smashes > 0 ? <BigButton label={smashing ? 'Keep it' : 'Smash one'} tone="gold" onPress={() => setSmashing((s) => !s)} style={styles.button} /> : null}
        <BigButton label={resting ? 'Hint soon' : 'Hint'} tone="soft" onPress={hint} disabled={resting || freed} style={styles.button} />
        <BigButton
          label="Start again"
          tone="soft"
          disabled={freed}
          onPress={() => {
            setPile(start);
            setSlides(0);
            setHinted(-1);
            setSmashes(rules.luck[luck]);
            setSmashing(false);
          }}
          style={styles.button}
        />
      </View>
    </View>
  );
}

type PieceProps = {
  pile: Pile;
  rock: number;
  size: number;
  hinted: boolean;
  target: boolean;
  out?: Animated.Value;
  onMove: (rock: number, by: number) => void;
  onTap: (rock: number) => void;
};

function RockPiece({ pile, rock, size, hinted, target, out, onMove, onTap }: PieceProps) {
  const { x, y, w, h } = pile[rock];
  const tall = h > w;
  const [at] = useState(() => new Animated.Value((tall ? y : x) * size));
  const now = useRef({ pile, size, onMove, onTap });
  useEffect(() => {
    now.current = { pile, size, onMove, onTap };
  });
  const home = (tall ? y : x) * size;
  useEffect(() => {
    const go = Animated.timing(at, { toValue: home, duration: 130, useNativeDriver: false });
    go.start();
    return () => go.stop();
  }, [at, home]);

  const room = useRef<[number, number]>([0, 0]);
  const pan = useMemo(() => {
    const by = (g: { dx: number; dy: number }) => Math.max(room.current[0], Math.min(room.current[1], (tall ? g.dy : g.dx) / now.current.size));
    const base = () => {
      const r = now.current.pile[rock];
      return tall ? r.y : r.x;
    };
    const drop = (_: unknown, g: { dx: number; dy: number }) => {
      const steps = Math.round(by(g));
      Animated.timing(at, { toValue: (base() + steps) * now.current.size, duration: 90, useNativeDriver: false }).start();
      if (steps) now.current.onMove(rock, steps);
      else if (Math.hypot(g.dx, g.dy) < 8) now.current.onTap(rock);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        room.current = roomFor(now.current.pile, rock);
      },
      onPanResponderMove: (_, g) => at.setValue((base() + by(g)) * now.current.size),
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop,
    });
  }, [at, rock, tall]);

  const lift = out ? out.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 3] }) : 0;
  return (
    <Animated.View
      {...pan.panHandlers}
      testID={`rock-${rock}`}
      accessible
      accessibilityLabel={rock === 0 ? 'The dragon stone' : `A rock ${Math.max(w, h)} squares ${tall ? 'tall' : 'long'}`}
      style={[
        styles.rock,
        hinted && styles.hinted,
        target && styles.target,
        { width: w * size, height: h * size, left: tall ? x * size : at, top: tall ? at : y * size, transform: [{ translateY: lift }], zIndex: out ? 5 : 1 },
      ]}
    >
      <Image
        source={rock === 0 ? DRAGON_BLOCK_ART : ROCK_ART[`${w}x${h}`]}
        style={{ width: w * size - 4, height: h * size - 4 }}
        resizeMode="stretch"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 10, gap: 8 },
  says: { fontFamily: fonts.bodyBold, fontSize: 17, textAlign: 'center', color: colors.white },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pit: { padding: 4, borderWidth: 6, borderColor: '#5B3B22', borderRadius: 14, backgroundColor: '#8A5A34' },
  square: { position: 'absolute', borderRadius: 8, backgroundColor: '#9C6A40' },
  gap: { position: 'absolute', top: -12, height: 18, marginLeft: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5C9E54' },
  arrow: { fontSize: 14, lineHeight: 16, color: colors.gold },
  rock: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  hinted: { backgroundColor: colors.gold },
  target: { backgroundColor: colors.coral },
  buttons: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  button: { flex: 1, maxWidth: 190, paddingHorizontal: 6 },
});
