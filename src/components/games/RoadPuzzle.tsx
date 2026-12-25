import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { siteArt } from '../../data/buildingArt';
import type { MiniGame } from '../../data/miniGames';
import { followRoad, hintRoad, makeRoad, missedStops, turnStone, type Stone, type Stop } from '../../game/roadPuzzle';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { BigButton } from '../BigButton';
import { CostIcon } from '../CostRow';
import { pressNow } from './pressNow';

const HOUSE = 64;
const STEP_MS = 170;
const STOP_NAME: Record<Stop, string> = { flour: 'flour', wood: 'firewood' };

type Props = { game: Extract<MiniGame, { kind: 'road' }>; onWin: () => void };

export function RoadPuzzle({ game, onWin }: Props) {
  const [road, setRoad] = useState(() => makeRoad(game.rules));
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [hinted, setHinted] = useState(-1);
  const { path, through } = followRoad(road);
  const missed = missedStops(road, path);
  const done = through && !missed.length;
  const size = Math.floor(Math.min((box.w - 24) / road.cols, (box.h - HOUSE * 2 - 8) / road.rows, 92));
  const width = size * road.cols;

  const [walk] = useState(() => new Animated.Value(0));
  const won = useRef(onWin);
  useEffect(() => {
    won.current = onWin;
  });
  const steps = path.length + 1;
  useEffect(() => {
    if (!done) return;
    const run = Animated.timing(walk, { toValue: steps, duration: 300 + steps * STEP_MS, delay: 250, useNativeDriver: false });
    run.start(({ finished }) => finished && won.current());
    return () => run.stop();
  }, [done, steps, walk]);

  const turn = (at: number) => {
    if (done) return;
    Haptics.selectionAsync().catch(() => undefined);
    setHinted(-1);
    setRoad((r) => turnStone(r, at));
  };
  const hint = () => {
    const h = hintRoad(road);
    if (!h || done) return;
    setRoad(h.road);
    setHinted(h.at);
  };

  // Where the walker is after each step: the camp, every stone on the path, and the far side.
  const col = (at: number) => (at % road.cols) * size;
  const row = (at: number) => HOUSE + Math.floor(at / road.cols) * size;
  const xs = [road.from * size, ...path.map(col), road.to * size];
  const ys = [HOUSE - size * 0.8, ...path.map(row), HOUSE + road.rows * size - size * 0.3];
  const at = xs.map((_, i) => i);

  const says = done
    ? 'The path is open!'
    : through
      ? `Almost! You still need the ${missed.map((s) => STOP_NAME[s]).join(' and the ')}.`
      : path.length ? 'Good! Make the gold path reach the bakery.' : 'Tap the stones to turn them. Start at the camp!';

  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <Text style={styles.says} accessibilityLiveRegion="polite">{says}</Text>
      <View style={styles.space} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {size > 0 ? (
          <View style={{ width, height: size * road.rows + HOUSE * 2 }}>
            <House art={siteArt('castle', 1)} name="Camp" x={road.from * size + size / 2} width={width} />
            <View style={[styles.grid, { width }]}>
              {road.stones.map((stone, i) => (
                <StoneTile key={i} at={i} stone={stone} size={size} lit={path.includes(i)} hinted={hinted === i} onTurn={turn} />
              ))}
            </View>
            <House art={game.goalArt} name={game.goal} x={road.to * size + size / 2} width={width} />
            {done ? (
              <Animated.View
                style={[
                  styles.walker,
                  {
                    left: walk.interpolate({ inputRange: at, outputRange: xs }),
                    top: walk.interpolate({ inputRange: at, outputRange: ys }),
                  },
                ]}
              >
                <Sprite who="pip" action="walk" size={size} cycleMs={500} />
              </Animated.View>
            ) : null}
          </View>
        ) : null}
      </View>
      <BigButton label="Give me a hint" tone="soft" onPress={hint} disabled={done} style={styles.hint} />
    </View>
  );
}

/** Stands above or below the column where the path has to start or end. */
function House({ art, name, x, width }: { art: ImageSourcePropType; name: string; x: number; width: number }) {
  // The name goes on the side with more room.
  const left = x > width / 2;
  return (
    <View style={styles.houseRow}>
      <Image source={art} style={[styles.house, { left: x - HOUSE / 2 }]} resizeMode="contain" />
      <Text style={[styles.houseName, left ? { right: width - x + HOUSE / 2 + 4 } : { left: x + HOUSE / 2 + 4 }]}>{name}</Text>
    </View>
  );
}

type TileProps = { at: number; stone: Stone; size: number; lit: boolean; hinted: boolean; onTurn: (at: number) => void };

function StoneTile({ at, stone, size, lit, hinted, onTurn }: TileProps) {
  const [spin] = useState(() => new Animated.Value(stone.turns));
  useEffect(() => {
    Animated.timing(spin, { toValue: stone.turns, duration: 140, useNativeDriver: false }).start();
  }, [spin, stone.turns]);

  const inner = size - 4;
  const wide = Math.round(inner * 0.34);
  const arm = { position: 'absolute' as const, backgroundColor: lit ? colors.gold : '#C99A62' };
  const from = (inner - wide) / 2;
  return (
    <View
      {...pressNow(() => onTurn(at))}
      style={{ width: size, height: size, padding: 2 }}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Path stone ${at + 1}${stone.stop ? `, ${STOP_NAME[stone.stop]}` : ''}${lit ? ', joined to the camp' : ''}`}
    >
      <Animated.View
        style={[
          styles.tile,
          hinted && styles.tileHinted,
          { transform: [{ rotate: spin.interpolate({ inputRange: [0, 4], outputRange: ['0deg', '360deg'] }) }] },
        ]}
      >
        {/* Drawn as it lies before any turn: up and down, or up and right. */}
        <View style={[arm, { left: from, top: 0, width: wide, height: stone.shape === 'straight' ? inner : from + wide }]} />
        {stone.shape === 'bend' ? <View style={[arm, { left: from, top: from, width: inner - from, height: wide, borderBottomLeftRadius: wide / 2 }]} /> : null}
      </Animated.View>
      {stone.stop ? (
        <View style={styles.stopWrap}>
          <View style={[styles.stop, lit && styles.stopLit]}>
            {stone.stop === 'wood' ? <CostIcon kind="wood" size={18} /> : <Text style={styles.flour}>🌾</Text>}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 10, gap: 6 },
  says: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 21, minHeight: 42, textAlign: 'center', color: colors.white },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { flex: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: '#86C26B' },
  tileHinted: { backgroundColor: '#D8F0A8' },
  stopWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  stop: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    borderWidth: 3,
    borderColor: '#8A5A33',
  },
  stopLit: { borderColor: colors.meadowDeep, backgroundColor: '#E4F7D8' },
  flour: { fontSize: 17 },
  houseRow: { height: HOUSE },
  house: { position: 'absolute', width: HOUSE, height: HOUSE },
  houseName: { position: 'absolute', top: HOUSE / 2 - 12, fontFamily: fonts.displaySemi, fontSize: 18, color: colors.white },
  walker: { position: 'absolute', pointerEvents: 'none' },
  hint: { alignSelf: 'center', minWidth: 200 },
});
