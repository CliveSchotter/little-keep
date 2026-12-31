import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import {
  ARENA_ART,
  BOSS_MOVE_ART,
  GOLEM_ACTS,
  GOLEM_COLS,
  GOLEM_ROWS,
  GOLEM_SHEET,
  MOVE_ART,
  SPARK_ART,
  type GolemAct,
} from '../../data/bossArt';
import type { BossRules } from '../../data/miniGames';
import type { HeroId } from '../../data/types';
import { bossTurn, fightGot, heroTurn, levelPlus, nextMove, startFight, type Fight } from '../../game/bossFight';
import { tossSays, type Toss } from '../../game/dice';
import type { Luck } from '../../game/luck';
import { canCast, MAX_SPARKS, MOVE_LIST, MOVES, type Move, type MoveId } from '../../game/spells';
import type { Got } from '../../game/tries';
import { KeeperHero } from '../KeeperSword';
import { useKidsStore } from '../../store/kidsStore';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { DiceThrow, SixDie, TOSS_MS } from './Dice';
import { pressNow } from './pressNow';

type Props = { rules: BossRules; luck: Luck; losses: number; onWin: () => void; onLose: (got: Got) => void };
/** What flies across: from the heroes to the boss, or back. */
type Shot = { id: number; art: ImageSourcePropType; way: 1 | -1; n: number };
type Float = { id: number; text: string; on: 'boss' | 'heroes'; color: string };

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const buzz = (style: Haptics.ImpactFeedbackStyle) => Haptics.impactAsync(style).catch(() => undefined);
const FLY_MS = 420;
/** Never sends anybody to a button they can't press yet. */
const skinSays = (f: Fight) =>
  canCast('fire', f.sparks) ? 'His stone skin is on. Tap Fire Bolt to break it!' : 'Stone skin takes half. Tap Attack to earn sparks!';

export function BossFight({ rules, luck, losses, onWin, onLose }: Props) {
  const hero = useKidsStore((s) => s.avatar);
  const recruited = useKidsStore((s) => s.recruited);
  const xp = useKidsStore((s) => s.heroXp[s.avatar]);
  const friends = recruited.filter((id) => id !== hero);

  const [fight, setFight] = useState<Fight>(() => startFight(rules, luck, losses, { friends: friends.length, plus: levelPlus(xp) }));
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(() =>
    fight.asleep ? `${rules.name} yawns. You get a free turn! Tap a move.` : fight.skin ? skinSays(fight) : 'Your turn! Tap Attack to knock out his grumps.'
  );
  const [act, setAct] = useState<{ name: GolemAct; take: number }>({ name: 'idle', take: 0 });
  const [swing, setSwing] = useState(0);
  const [thrown, setThrown] = useState<{ id: number; toss?: Toss; plain?: number[] } | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [float, setFloat] = useState<Float | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [shake] = useState(() => new Animated.Value(0));
  const [lunge] = useState(() => new Animated.Value(0));

  const live = useRef({ fight, busy: false, gone: false, id: 0 });
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });
  useEffect(() => {
    const now = live.current;
    now.gone = false;
    return () => {
      now.gone = true;
    };
  }, []);

  const next = nextMove(fight);

  const play = async (id: MoveId) => {
    const now = live.current;
    if (now.busy) return;
    const turn = heroTurn(now.fight, id);
    if (!turn) {
      setSays(`${MOVES[id].name} needs ${MOVES[id].cost} ${MOVES[id].cost === 1 ? 'spark' : 'sparks'}. Attack to earn one.`);
      return;
    }
    now.busy = true;
    setBusy(true);
    const newId = () => (now.id += 1);
    const set = (f: Fight) => {
      now.fight = f;
      setFight(f);
    };
    const golem = (name: GolemAct) => setAct({ name, take: newId() });
    const rest = (f: Fight) => golem(f.skin ? 'skin' : 'idle');
    const jolt = (strength: number) => {
      shake.setValue(strength);
      Animated.timing(shake, { toValue: 0, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    };
    buzz(Haptics.ImpactFeedbackStyle.Light);

    // ---- the heroes' half
    const move = MOVES[id];
    if (turn.toss) {
      // Sparks are paid when the spell is said, and the rest shows once it lands.
      setFight({ ...now.fight, sparks: turn.fight.sparks });
      setThrown({ id: newId(), toss: turn.toss });
      setSays(`${move.name}! The dice roll...`);
      await wait(TOSS_MS);
      if (now.gone) return;
      setSays(tossSays(turn.toss));
      await wait(750);
      if (now.gone) return;
    }
    if (move.does === 'hit') {
      if (move.magic) {
        setShot({ id: newId(), art: MOVE_ART.fire, way: 1, n: 1 });
        await wait(FLY_MS);
      } else {
        setSwing(newId());
        Animated.sequence([
          Animated.timing(lunge, { toValue: 1, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: false }),
          Animated.timing(lunge, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        ]).start();
        await wait(280);
      }
      if (now.gone) return;
      setShot(null);
      golem('hurt');
      jolt(4);
      buzz(Haptics.ImpactFeedbackStyle.Heavy);
      setFloat({ id: newId(), text: `−${turn.n}`, on: 'boss', color: '#FFE27A' });
      setSays(
        turn.softened
          ? `Clonk! Stone skin takes half. ${turn.n} grumps gone.`
          : turn.broke
            ? `Crack! His stone skin falls off, and ${turn.n} grumps are gone!`
            : `Bonk! ${turn.n} grumps gone.`
      );
    } else if (move.does === 'heal') {
      setFloat({ id: newId(), text: `+${turn.n} ❤️`, on: 'heroes', color: '#FFD0DA' });
      setSays(`That feels better. ${turn.n} hearts back.`);
    } else setSays('A big shiny bubble! It stops the next hit.');
    set(turn.fight);
    await wait(950);
    if (now.gone) return;
    setThrown(null);

    if (turn.fight.status === 'won') {
      golem('tired');
      setSays('All the grumps are gone!');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await wait(1100);
      if (now.gone) return;
      golem('wave');
      setSays('"Oh! You are friends of the dragon!"');
      await wait(1900);
      if (now.gone) return;
      golem('sit');
      await wait(450);
      if (now.gone) return;
      golem('asleep');
      setSays('Zzz...');
      await wait(1000);
      if (!now.gone) ends.current.onWin();
      return;
    }
    rest(turn.fight);
    if (turn.turnedCross) {
      setSays(`Half his grumps are gone, and now ${rules.name} is CROSS!`);
      golem('quake');
      jolt(7);
      await wait(1500);
      if (now.gone) return;
    }

    // ---- the boss's half
    const back = bossTurn(now.fight);
    if (!back.move) {
      setSays(`${rules.name} yawns and scratches his beard.`);
      await wait(1000);
      if (now.gone) return;
    } else if (!back.dice.length) {
      golem('skin');
      setSays('He grows his stone skin. Attacks do half, but fire breaks it!');
      buzz(Haptics.ImpactFeedbackStyle.Medium);
      set(back.fight);
      await wait(1400);
      if (now.gone) return;
    } else {
      setSays(`${rules.name}: ${rules.moves[back.move].name}!`);
      setThrown({ id: newId(), plain: back.dice });
      await wait(TOSS_MS + 350);
      if (now.gone) return;
      golem(back.move === 'quake' ? 'quake' : 'smash');
      await wait(back.move === 'quake' ? 740 : 560);
      if (now.gone) return;
      if (back.move === 'rocks') {
        setShot({ id: newId(), art: BOSS_MOVE_ART.rocks, way: -1, n: 3 });
        await wait(FLY_MS);
        if (now.gone) return;
        setShot(null);
      }
      jolt(back.popped ? 3 : back.move === 'quake' ? 14 : 7);
      buzz(Haptics.ImpactFeedbackStyle.Heavy);
      setFloat({ id: newId(), text: back.popped ? 'Pop!' : `−${back.n} ❤️`, on: 'heroes', color: back.popped ? '#CDEBFF' : '#FFB3A6' });
      setSays(back.popped ? 'Pop! The bubble stopped it all.' : `Ouch! ${back.n} hearts gone.`);
      set(back.fight);
      await wait(1050);
      if (now.gone) return;
      setThrown(null);
      if (back.fight.status === 'lost') {
        golem('wave');
        setSays('Phew! Everybody is out of puff.');
        await wait(1300);
        if (!now.gone) ends.current.onLose(fightGot(back.fight));
        return;
      }
      rest(back.fight);
    }
    set(back.fight);
    const coming = nextMove(back.fight);
    setSays(
      coming === 'quake' && !back.fight.bubble && canCast('shield', back.fight.sparks)
        ? 'Look out, a big hit is coming! Tap Bubble?'
        : back.fight.hearts <= back.fight.maxHearts * 0.3 && canCast('heal', back.fight.sparks)
          ? 'You are nearly out of hearts! Tap Heal?'
          : back.fight.skin
            ? skinSays(back.fight)
            : 'Your turn! Tap a move.'
    );
    now.busy = false;
    setBusy(false);
  };

  // The golem stands in the ring of stones, and the heroes on the grass in front of it.
  const big = Math.min(box.w * 0.72, box.h * 0.74);
  const small = Math.min(box.w * 0.3, box.h * 0.32);
  const at = { boss: { x: box.w * 0.62, y: box.h * 0.48 }, heroes: { x: box.w * 0.2, y: box.h * 0.73 } };
  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <View style={styles.arena} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 ? (
          <Animated.View
            style={[StyleSheet.absoluteFill, { transform: [{ translateX: shake.interpolate(WOBBLE_X) }, { translateY: shake.interpolate(WOBBLE_Y) }] }]}
          >
            {/* A little bigger than its box, so the edges stay out of view when the ground shakes. */}
            <Image source={ARENA_ART} style={{ position: 'absolute', left: -14, top: -14, width: box.w + 28, height: box.h + 28 }} resizeMode="cover" />
            {fight.cross && fight.status === 'fighting' ? (
              <View style={[styles.cross, { left: at.boss.x - big * 0.42, top: at.boss.y - big * 0.4, width: big * 0.84, height: big * 0.84, borderRadius: big }]} />
            ) : null}
            <View style={[styles.shadow, { left: at.boss.x - big * 0.38, top: at.boss.y + big * 0.32, width: big * 0.76, height: big * 0.2, borderRadius: big }]} />
            <View style={{ position: 'absolute', left: at.boss.x - big / 2, top: at.boss.y - big / 2 }}>
              <Golem act={act.name} take={act.take} size={big} />
            </View>
            {friends.map((id, i) => (
              <View key={id} style={{ position: 'absolute', left: at.heroes.x + (i === 0 ? -0.62 : i === 1 ? 0.12 : -0.3) * small, top: at.heroes.y - small * (i === 2 ? 1.12 : 0.92) }}>
                <Sprite who={id} action="idle" size={small * 0.72} dir={1} cycleMs={1700} phase={0.3 * (i + 1)} />
              </View>
            ))}
            <Animated.View
              style={{
                position: 'absolute',
                left: at.heroes.x - small / 2,
                top: at.heroes.y - small * 0.62,
                transform: [
                  { translateX: lunge.interpolate({ inputRange: [0, 1], outputRange: [0, box.w * 0.22] }) },
                  { translateY: lunge.interpolate({ inputRange: [0, 1], outputRange: [0, -box.h * 0.12] }) },
                ],
              }}
            >
              <Hero who={hero} size={small} swing={swing} />
            </Animated.View>
            {fight.bubble ? <View style={[styles.bubble, { left: at.heroes.x - small * 0.82, top: at.heroes.y - small * 1.0, width: small * 1.64, height: small * 1.5, borderRadius: small }]} /> : null}
            {shot ? <Flying key={shot.id} shot={shot} from={shot.way > 0 ? at.heroes : at.boss} to={shot.way > 0 ? at.boss : at.heroes} size={small * 0.6} /> : null}
            {float ? <Floating key={float.id} float={float} at={at[float.on]} /> : null}
          </Animated.View>
        ) : null}

        <View style={styles.top}>
          <Bar label={rules.name} n={fight.grumps} max={fight.maxGrumps} word="grumps" color={fight.cross ? '#E8481C' : '#8E5BD6'} icon="😠" />
          {fight.status === 'fighting' ? (
            <View style={styles.next} accessible accessibilityLabel={next ? `Next he does: ${rules.moves[next].name}` : 'Next he yawns'}>
              <Text style={styles.nextWord}>Next:</Text>
              {next ? <Image source={BOSS_MOVE_ART[next]} style={styles.nextArt} resizeMode="contain" /> : null}
              <Text style={[styles.nextName, next === 'quake' && styles.nextBig]}>{next ? rules.moves[next].name : 'A big yawn'}</Text>
              {next ? Array.from({ length: rules.moves[next].dice }, (_, i) => <SixDie key={i} n={((i * 2) % 6) + 1} size={20} red />) : null}
            </View>
          ) : null}
        </View>
        {thrown ? (
          <View style={styles.dice}>
            <DiceThrow key={thrown.id} toss={thrown.toss} plain={thrown.plain} width={box.w} />
          </View>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.says} numberOfLines={2} accessibilityLiveRegion="polite">{says}</Text>
        <View style={styles.mine}>
          <Bar label="You" n={fight.hearts} max={fight.maxHearts} word="hearts" color="#E8405C" icon="❤️" />
          <View style={styles.sparks} accessible accessibilityLabel={`${fight.sparks} of ${MAX_SPARKS} sparks`}>
            {Array.from({ length: MAX_SPARKS }, (_, i) => (
              <Image key={i} source={SPARK_ART} style={[styles.spark, i >= fight.sparks && styles.sparkGone]} resizeMode="contain" />
            ))}
          </View>
        </View>
        <View style={styles.moves}>
          {MOVE_LIST.map((m) => (
            <MoveButton key={m.id} move={m} ready={canCast(m.id, fight.sparks)} busy={busy} onPress={() => void play(m.id)} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** While a shake dies away from up to 14 to nothing, the ground jumps this way and that, less and less. */
const WOBBLE_X = { inputRange: [0, 2, 4, 6, 8, 10, 12, 14], outputRange: [0, 1, -2, 3, -4, 5, -6, 7] };
const WOBBLE_Y = { inputRange: [0, 2, 4, 6, 8, 10, 12, 14], outputRange: [0, -2, 3, -5, 6, -8, 9, -11] };

/** Stays mounted from act to act: a new picture would be blank for a moment. `take` starts an act from its first frame. */
function Golem({ act, take, size }: { act: GolemAct; take: number; size: number }) {
  const { from, frames, ms, loop } = GOLEM_ACTS[act];
  const [shown, setShown] = useState({ take, frame: 0 });
  useEffect(() => {
    if (!ms) return;
    const t0 = Date.now();
    const timer = setInterval(() => {
      const n = Math.floor(((Date.now() - t0) / ms) * frames);
      const frame = loop ? n % frames : Math.min(frames - 1, n);
      setShown((s) => (s.take === take && s.frame === frame ? s : { take, frame }));
    }, 40);
    return () => clearInterval(timer);
  }, [frames, loop, ms, take]);
  const frame = ms && shown.take === take ? shown.frame : 0;
  const cell = from + frame;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden' }}>
      <Image
        source={GOLEM_SHEET}
        style={{
          position: 'absolute',
          left: -(cell % GOLEM_COLS) * size,
          top: -Math.floor(cell / GOLEM_COLS) * size,
          width: size * GOLEM_COLS,
          height: size * GOLEM_ROWS,
        }}
        resizeMode="stretch"
      />
    </View>
  );
}

const SWING_MS = 640;

/** Swings once each time `swing` changes, and then stands ready. */
function Hero({ who, size, swing }: { who: HeroId; size: number; swing: number }) {
  /** The last swing that is over. */
  const [over, setOver] = useState(0);
  useEffect(() => {
    if (!swing) return;
    const t = setTimeout(() => setOver(swing), SWING_MS);
    return () => clearTimeout(t);
  }, [swing]);
  const busy = swing !== over;
  const hasSword = useKidsStore((s) => s.hasSword);
  return <KeeperHero who={who} hasSword={hasSword} out={who === 'pip' || !busy} action={busy ? 'attack' : 'idle'} take={swing} size={size} dir={1} cycleMs={busy ? SWING_MS : 1900} />;
}

function Flying({ shot, from, to, size }: { shot: Shot; from: { x: number; y: number }; to: { x: number; y: number }; size: number }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const go = Animated.timing(t, { toValue: 1, duration: FLY_MS, easing: Easing.linear, useNativeDriver: false });
    go.start();
    return () => go.stop();
  }, [t]);
  return (
    <Animated.Image
      source={shot.art}
      style={{
        position: 'absolute',
        left: from.x - size / 2,
        top: from.y - size / 2,
        width: size,
        height: size,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, to.x - from.x] }) },
          { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (to.y - from.y) / 2 - 60, to.y - from.y] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', shot.way > 0 ? '40deg' : '-200deg'] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) },
        ],
      }}
      resizeMode="contain"
    />
  );
}

function Floating({ float, at }: { float: Float; at: { x: number; y: number } }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const go = Animated.timing(t, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: false });
    go.start();
    return () => go.stop();
  }, [t]);
  return (
    <Animated.Text
      style={[
        styles.float,
        {
          left: at.x - 80,
          top: at.y - 70,
          color: float.color,
          opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0.6, 1.25, 1, 1] }) },
          ],
        },
      ]}
    >
      {float.text}
    </Animated.Text>
  );
}

function Bar({ label, n, max, word, color, icon }: { label: string; n: number; max: number; word: string; color: string; icon: string }) {
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${n} of ${max} ${word}`}>
      <View style={[styles.fill, { width: `${(n / max) * 100}%`, backgroundColor: color }]} />
      <Text style={styles.barText} numberOfLines={1}>{`${label}  ${icon} ${n}`}</Text>
    </View>
  );
}

function MoveButton({ move, ready, busy, onPress }: { move: Move; ready: boolean; busy: boolean; onPress: () => void }) {
  return (
    <View
      {...pressNow(onPress)}
      style={[styles.move, busy && styles.moveBusy, !ready && styles.moveOff]}
      accessible
      accessibilityRole="button"
      aria-disabled={busy || !ready}
      accessibilityLabel={`${move.name}. ${move.text}.${move.cost ? ` Costs ${move.cost} sparks.` : ''}`}
      testID={`move-${move.id}`}
    >
      <Image source={MOVE_ART[move.id]} style={styles.moveArt} resizeMode="contain" />
      <View style={styles.moveWords}>
        <View style={styles.moveTop}>
          <Text style={styles.moveName} numberOfLines={1}>{move.name}</Text>
          {Array.from({ length: move.cost }, (_, i) => (
            <Image key={i} source={SPARK_ART} style={styles.moveSpark} resizeMode="contain" />
          ))}
        </View>
        <View style={styles.moveTop}>
          {move.dice ? (
            <>
              <Text style={styles.moveDice}>{move.dice}</Text>
              <SixDie n={5} size={17} />
            </>
          ) : null}
          <Text style={styles.moveText} numberOfLines={1}>{move.text}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#4C5A33' },
  arena: { flex: 1, overflow: 'hidden' },
  cross: { position: 'absolute', backgroundColor: 'rgba(255, 90, 30, 0.28)' },
  shadow: { position: 'absolute', backgroundColor: 'rgba(30, 26, 20, 0.32)' },
  bubble: { position: 'absolute', backgroundColor: 'rgba(150, 215, 255, 0.32)', borderWidth: 4, borderColor: 'rgba(225, 245, 255, 0.95)' },
  float: { position: 'absolute', width: 160, textAlign: 'center', fontFamily: fonts.display, fontSize: 38, textShadowColor: colors.ink, textShadowRadius: 6 },
  top: { position: 'absolute', left: 10, right: 10, top: 8, gap: 6, alignItems: 'flex-end' },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 16,
    backgroundColor: colors.panel,
    borderWidth: 2,
    borderColor: colors.border,
  },
  nextWord: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft },
  nextArt: { width: 30, height: 30 },
  nextName: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.ink },
  nextBig: { color: '#C02A12' },
  dice: { position: 'absolute', left: 0, right: 0, bottom: 6, alignItems: 'center', pointerEvents: 'none' },
  panel: { padding: 8, gap: 6, backgroundColor: colors.cream, borderTopWidth: 4, borderTopColor: colors.gold },
  says: { minHeight: 40, fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20, textAlign: 'center', textAlignVertical: 'center', color: colors.ink },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { flexGrow: 1, flexShrink: 1, alignSelf: 'stretch', height: 26, borderRadius: 13, borderWidth: 3, borderColor: colors.cream, backgroundColor: '#3B4A54', overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  barText: { paddingHorizontal: 10, fontFamily: fonts.displaySemi, fontSize: 14, lineHeight: 18, color: colors.white, textShadowColor: colors.ink, textShadowRadius: 3 },
  sparks: { flexDirection: 'row', gap: 1 },
  spark: { width: 25, height: 25 },
  sparkGone: { opacity: 0.2 },
  moves: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  move: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: colors.goldDeep,
    backgroundColor: colors.white,
    cursor: 'pointer',
  },
  moveBusy: { opacity: 0.55 },
  moveOff: { opacity: 0.4, borderColor: colors.border },
  moveArt: { width: 40, height: 40, pointerEvents: 'none' },
  moveWords: { flex: 1, pointerEvents: 'none' },
  moveTop: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  moveName: { fontFamily: fonts.displaySemi, fontSize: 17, lineHeight: 21, color: colors.ink },
  moveSpark: { width: 15, height: 15 },
  moveDice: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.ink },
  moveText: { flexShrink: 1, fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.inkSoft },
});
