import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import { HERO_ART } from '../../data/heroArt';
import type { JewelRules } from '../../data/miniGames';
import { GATE_ART, GEM_ART } from '../../data/questArt';
import { besides, burst, locksGot, locksLeft, makeBoard, movesFor, movesOf, runsOf, settle, shuffle, swap, type Board, type Jewel } from '../../game/jewels';
import type { Luck } from '../../game/luck';
import type { Got } from '../../game/tries';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';

const SWAP_MS = 170;
const POP_MS = 190;
const FALL_MS = 260;
/** After this long without a move, two jewels wiggle. */
const NUDGE_MS = 9000;
const SCENE = 150;
const TROLL = 58;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

type Props = { rules: JewelRules; luck: Luck; losses: number; onWin: () => void; onLose: (got: Got) => void };

export function JewelMatch({ rules, luck, losses, onWin, onLose }: Props) {
  const [board, setBoard] = useState(() => makeBoard(rules));
  const [total] = useState(() => movesFor(rules, luck, losses));
  const [moves, setMoves] = useState(total);
  const [popping, setPopping] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [nudge, setNudge] = useState<number[]>([]);
  const [says, setSays] = useState('Line up three jewels. Purple squares are locks!');
  const [box, setBox] = useState({ w: 0, h: 0 });
  /** What the finger works with between renders. `from` is where it went down, until it has swapped something. */
  const live = useRef({ board, moves, picked, busy: false, gone: false, size: 0, from: null as number | null });
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });

  const size = Math.floor(Math.min((box.w - 16) / board.cols, box.h / board.rows, 64));
  useEffect(() => {
    live.current.size = size;
  }, [size]);
  useEffect(() => {
    const now = live.current;
    now.gone = false;
    return () => {
      now.gone = true;
    };
  }, []);

  const left = locksLeft(board);
  const over = left === 0 || moves === 0;
  useEffect(() => {
    if (over) return;
    const t = setTimeout(() => setNudge(movesOf(live.current.board)[0] ?? []), NUDGE_MS);
    return () => clearTimeout(t);
  }, [moves, over]);

  const pan = useMemo(() => {
    const now = live.current;
    const show = (next: Board) => {
      now.board = next;
      setBoard(next);
    };
    const pick = (at: number | null) => {
      now.picked = at;
      setPicked(at);
    };

    const play = async (a: number, b: number) => {
      now.busy = true;
      pick(null);
      setNudge([]);
      show(swap(now.board, a, b));
      await wait(SWAP_MS);
      if (!runsOf(now.board).length) {
        if (now.gone) return;
        show(swap(now.board, a, b));
        setSays('Those two line nothing up. Try another pair.');
        await wait(SWAP_MS);
        now.busy = false;
        return;
      }
      now.moves -= 1;
      setMoves(now.moves);
      let chain = 0;
      for (let hit = burst(now.board, [a, b]); hit.gone.length; hit = burst(now.board)) {
        if (now.gone) return;
        chain += 1;
        Haptics.impactAsync(hit.broken.length ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        setPopping(hit.gone.map((at) => now.board.cells[at].id));
        if (hit.broken.length) setSays(hit.broken.length > 1 ? `Crack! ${hit.broken.length} locks broken!` : 'Crack! A lock broke!');
        else if (hit.stars.length) setSays('A star! Match it to clear its row and column.');
        else setSays(chain > 1 ? 'And again!' : 'Good! Now line some up on the purple squares.');
        await wait(POP_MS);
        if (now.gone) return;
        setPopping([]);
        show(settle(now.board, hit));
        await wait(FALL_MS);
      }
      if (now.gone) return;
      if (!locksLeft(now.board)) {
        setSays('The gate is open!');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        await wait(1300);
        if (!now.gone) ends.current.onWin();
        return;
      }
      if (!now.moves) {
        setSays('Hide! The trolls are here!');
        await wait(900);
        if (!now.gone) ends.current.onLose(locksGot(rules, now.board));
        return;
      }
      if (!movesOf(now.board).length) {
        setSays('Nothing left to line up, so here are new jewels.');
        show(shuffle(now.board));
      }
      now.busy = false;
    };

    const { cols, rows } = now.board;
    const cellAt = (x: number, y: number) => {
      const c = Math.floor(x / now.size);
      const r = Math.floor(y / now.size);
      return c >= 0 && c < cols && r >= 0 && r < rows ? r * cols + c : null;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        now.from = null;
        if (now.busy) return;
        const at = cellAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        if (at === null) return;
        Haptics.selectionAsync().catch(() => undefined);
        if (now.picked !== null && besides(now.board, now.picked, at)) void play(now.picked, at);
        else {
          now.from = at;
          pick(now.picked === at ? null : at);
        }
      },
      onPanResponderMove: (_, g) => {
        const start = now.from;
        if (start === null || now.busy || Math.max(Math.abs(g.dx), Math.abs(g.dy)) < now.size * 0.35) return;
        const across = Math.abs(g.dx) > Math.abs(g.dy);
        const step = across ? Math.sign(g.dx) : Math.sign(g.dy) * cols;
        const to = start + step;
        now.from = null;
        if (to >= 0 && to < cols * rows && besides(now.board, start, to)) void play(start, to);
      },
    });
  }, [rules]);

  const near = 1 - moves / total;
  const opened = left === 0;
  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <View style={styles.scene}>
        <Image source={HERO_ART.mira} style={styles.mira} resizeMode="contain" />
        <Image source={opened ? GATE_ART.open : GATE_ART.shut} style={styles.gate} resizeMode="contain" />
        {[0, 1, 2].map((n) => (
          <View key={n} style={[styles.troll, { left: `${2 + near * 38}%`, marginLeft: n * 22 - 44, bottom: 6 + (n % 2) * 12 }]}>
            <Sprite who="troll" action={opened ? 'idle' : 'walk'} size={TROLL} cycleMs={900} phase={n * 0.3} />
          </View>
        ))}
        <View style={styles.counts}>
          <Count n={moves} name={moves === 1 ? 'move' : 'moves'} hot={moves <= 4} />
          <Count n={left} name={left === 1 ? 'lock' : 'locks'} />
        </View>
      </View>
      <Text style={styles.says} accessibilityLiveRegion="polite">{says}</Text>
      <View style={styles.space} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {size > 0 ? (
          <View style={[styles.board, { width: size * board.cols + 8, height: size * board.rows + 8 }]}>
            <View {...pan.panHandlers} style={{ width: size * board.cols, height: size * board.rows }} testID="jewels">
              <View style={styles.still}>
                {board.locks.map((lock, at) => (
                  <View key={at} style={[styles.cell, { left: (at % board.cols) * size, top: Math.floor(at / board.cols) * size, width: size, height: size }]}>
                    <View style={[styles.back, lock && styles.lock, picked === at && styles.picked]} />
                  </View>
                ))}
                {board.cells.map((jewel, at) => (
                  <Gem
                    key={jewel.id}
                    jewel={jewel}
                    col={at % board.cols}
                    row={Math.floor(at / board.cols)}
                    size={size}
                    popping={popping.includes(jewel.id)}
                    nudged={nudge.includes(at)}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Count({ n, name, hot }: { n: number; name: string; hot?: boolean }) {
  return (
    <View style={[styles.count, hot && styles.countHot]} accessible accessibilityLabel={`${n} ${name} left`}>
      <Text style={styles.countN}>{n}</Text>
      <Text style={styles.countName}>{name}</Text>
    </View>
  );
}

type GemProps = { jewel: Jewel; col: number; row: number; size: number; popping: boolean; nudged: boolean };

const Gem = memo(function Gem({ jewel, col, row, size, popping, nudged }: GemProps) {
  // New jewels drop in from above the board.
  const [at] = useState(() => new Animated.ValueXY({ x: col, y: jewel.star ? row : row - 3 }));
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const go = Animated.timing(at, { toValue: { x: col, y: row }, duration: FALL_MS - 40, easing: Easing.out(Easing.quad), useNativeDriver: false });
    go.start();
    return () => go.stop();
  }, [at, col, row]);
  useEffect(() => {
    if (popping) {
      Animated.timing(scale, { toValue: 0, duration: POP_MS, useNativeDriver: false }).start();
      return;
    }
    if (!nudged) {
      scale.setValue(1);
      return;
    }
    const wiggle = Animated.loop(
      Animated.sequence([1.16, 1].map((toValue) => Animated.timing(scale, { toValue, duration: 320, useNativeDriver: false })))
    );
    wiggle.start();
    return () => wiggle.stop();
  }, [nudged, popping, scale]);

  return (
    <Animated.View style={[styles.cell, { left: Animated.multiply(at.x, size), top: Animated.multiply(at.y, size), width: size, height: size, transform: [{ scale }] }]}>
      {jewel.star ? <View style={styles.glow} /> : null}
      <Image source={GEM_ART[jewel.kind]} style={{ width: size * 0.74, height: size * 0.74 }} resizeMode="contain" />
      {jewel.star ? <Text style={[styles.star, { fontSize: size * 0.4 }]}>★</Text> : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingBottom: 10, gap: 6 },
  scene: { height: SCENE, overflow: 'hidden', backgroundColor: '#4C8A50' },
  gate: { position: 'absolute', left: '50%', bottom: 0, marginLeft: -76, width: 152, height: 144 },
  mira: { position: 'absolute', left: '50%', bottom: 14, marginLeft: -42, width: 84, height: 84 },
  troll: { position: 'absolute' },
  counts: { position: 'absolute', right: 10, top: 10, gap: 6 },
  count: { minWidth: 72, alignItems: 'center', borderRadius: 14, paddingVertical: 2, paddingHorizontal: 8, backgroundColor: colors.cream, borderWidth: 3, borderColor: colors.gold },
  countHot: { borderColor: colors.coral },
  countN: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.ink },
  countName: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 16, color: colors.inkSoft },
  says: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 21, textAlign: 'center', color: colors.white },
  space: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  board: { padding: 4, borderRadius: 14, backgroundColor: '#3B4A54', overflow: 'hidden' },
  // The board itself gets every touch, so where a touch lands is always measured from its corner.
  still: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: 1.5, right: 1.5, top: 1.5, bottom: 1.5, borderRadius: 9, backgroundColor: '#55666F' },
  lock: { backgroundColor: '#8E5BD6', borderWidth: 3, borderColor: '#D9BBFF' },
  picked: { backgroundColor: '#F5E6B8' },
  glow: { position: 'absolute', width: '88%', height: '88%', borderRadius: 100, backgroundColor: 'rgba(255, 240, 170, 0.75)' },
  star: { position: 'absolute', color: colors.white, textShadowColor: colors.ink, textShadowRadius: 4 },
});
