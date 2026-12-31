import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { MOVE_ART, SPARK_ART } from '../../data/bossArt';
import type { TiptoeRules } from '../../data/miniGames';
import { GLOW_ART } from '../../data/runArt';
import { SCALE_ART } from '../../data/storyArt';
import { BUSH_ART, SLEEPER_AWAKE, SLEEPER_COLS, SLEEPER_SHEET, SLEEPER_SNORE, SLEEPER_STIRS, STONE_ART, TWIG_ART, WOODS_ART } from '../../data/tiptoeArt';
import type { Luck } from '../../game/luck';
import { MAX_SPARKS } from '../../game/spells';
import { advice, blowBubble, canBubble, canHide, hide, rollOn, sneakGot, snapsOn, startSneak, stoneAt, trollBy, type Sneak } from '../../game/tiptoe';
import type { Got } from '../../game/tries';
import { useKidsStore } from '../../store/kidsStore';
import { colors, fonts, HOLD_STILL } from '../../theme/theme';
import { Sprite } from '../Actor';
import { RollingDie, SixDie } from './Dice';
import { pressNow } from './pressNow';

type Props = { rules: TiptoeRules; luck: Luck; losses: number; onWin: () => void; onLose: (got: Got) => void };

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const buzz = (style: Haptics.ImpactFeedbackStyle) => Haptics.impactAsync(style).catch(() => undefined);
const ROLL_MS = 650;
/** From stone to stone, on tiptoe and running back. */
const STEP_MS = 190;
const RUN_MS = 60;

function hint(s: Sneak): string {
  const gone = s.at - s.bush;
  const what = advice(s);
  if (what === 'bubble') return 'Shhh, a troll is close! A 2 snaps a twig here too. Tap Bubble?';
  if (what === 'hide') return `${gone} steps! Tap Hide, so you can't lose them?`;
  if (!s.hides && gone >= 4) return 'No more bushes. Be brave and tap Roll!';
  return gone ? 'Tap Roll to go on, or Hide to save your place.' : 'Tap Roll to sneak to the dragon scale!';
}

export function Tiptoe({ rules, luck, losses, onWin, onLose }: Props) {
  const hero = useKidsStore((s) => s.avatar);
  const hasSword = useKidsStore((s) => s.hasSword);
  const [sneak, setSneak] = useState(() => startSneak(rules, luck, losses));
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(() => hint(sneak));
  /** Where the hero is drawn, which is on the way while they walk. */
  const [step, setStep] = useState(sneak.at);
  const [dir, setDir] = useState(1);
  const [walking, setWalking] = useState(false);
  const [thrown, setThrown] = useState<{ id: number; die: number } | null>(null);
  const [snapAt, setSnapAt] = useState<number | null>(null);
  /** The troll that opened an eye, or all of them. */
  const [stirs, setStirs] = useState<number | 'all' | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [walk] = useState(() => new Animated.Value(sneak.at));

  const live = useRef({ sneak, step: sneak.at, busy: false, gone: false, id: 0 });
  const ends = useRef({ onWin, onLose });
  useEffect(() => {
    ends.current = { onWin, onLose };
  });
  useEffect(() => {
    const now = live.current;
    now.gone = false;
    return () => {
      now.gone = true;
      walk.stopAnimation();
    };
  }, [walk]);

  const keep = (s: Sneak) => {
    live.current.sneak = s;
    setSneak(s);
  };

  const goTo = async (to: number, ms: number) => {
    const now = live.current;
    const way = Math.sign(to - now.step);
    setWalking(true);
    while (now.step !== to && !now.gone) {
      const next = now.step + way;
      const dx = stoneAt(rules, next).x - stoneAt(rules, now.step).x;
      if (Math.abs(dx) > 0.001) setDir(dx > 0 ? 1 : -1);
      now.step = next;
      setStep(next);
      Animated.timing(walk, { toValue: next, duration: ms, easing: Easing.linear, useNativeDriver: false }).start();
      await wait(ms);
    }
    if (!now.gone) setWalking(false);
  };

  const roll = async () => {
    const now = live.current;
    const turn = now.busy ? null : rollOn(now.sneak);
    if (!turn) return;
    now.busy = true;
    setBusy(true);
    setThrown({ id: (now.id += 1), die: turn.die });
    setSays('The die rolls...');
    await wait(ROLL_MS + 350);
    if (now.gone) return;

    if (turn.how === 'on') {
      setSays(turn.spark ? 'A 6! You found a spark on the way.' : `${turn.die} quiet steps...`);
      await goTo(turn.sneak.at, STEP_MS);
      if (now.gone) return;
      keep(turn.sneak);
      setThrown(null);
      if (turn.sneak.status === 'won') {
        setSays('You have the scale! Now out of here, quick and quiet.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        await wait(1500);
        if (!now.gone) ends.current.onWin();
        return;
      }
    } else {
      setSnapAt(now.step);
      buzz(Haptics.ImpactFeedbackStyle.Heavy);
      if (turn.how === 'hushed') {
        setSays('Pop! The bubble hushed the twig. Nobody heard a thing.');
        keep(turn.sneak);
        await wait(1400);
        if (now.gone) return;
        setSnapAt(null);
        setThrown(null);
      } else {
        const lost = turn.sneak.status === 'lost';
        // The one beside the path here, or the next one ahead.
        const ahead = rules.trolls.findIndex((t) => t >= now.step);
        setStirs(lost ? 'all' : trollBy(rules, now.step) ?? (ahead < 0 ? rules.trolls.length - 1 : ahead));
        // The die would lie over the trolls that stir.
        setThrown(null);
        setSays(`A ${turn.die}... SNAP! ${lost ? 'They are all awake!' : 'A twig! Quick, back to the bush!'}`);
        keep({ ...turn.sneak, at: now.sneak.at });
        await wait(lost ? 1800 : 900);
        if (now.gone) return;
        if (lost) {
          ends.current.onLose(sneakGot(turn.sneak));
          return;
        }
        setSnapAt(null);
        await goTo(turn.sneak.at, RUN_MS);
        if (now.gone) return;
        keep(turn.sneak);
        const left = turn.sneak.hush;
        setSays(`Phew, he dozed off. ${left === 1 ? 'One more snap and they all wake up!' : `${left} more snaps would wake them all.`}`);
        await wait(1100);
        if (now.gone) return;
        setStirs(null);
      }
    }
    if (turn.how !== 'snap') setSays(hint(turn.sneak));
    now.busy = false;
    setBusy(false);
  };

  const tapHide = () => {
    const { sneak: s, busy: turning } = live.current;
    if (turning) return;
    if (!canHide(s)) return setSays(s.hides ? 'You are behind your bush already. Roll!' : 'No more bushes. Be brave and roll!');
    buzz(Haptics.ImpactFeedbackStyle.Light);
    keep(hide(s));
    setSays('Safe! A snap can only bring you back to here.');
  };
  const tapBubble = () => {
    const { sneak: s, busy: turning } = live.current;
    if (turning) return;
    if (!canBubble(s)) return setSays(s.bubble ? 'Your bubble is still up. Roll!' : 'A bubble needs a spark. Roll a 6 to find one.');
    buzz(Haptics.ImpactFeedbackStyle.Light);
    keep(blowBubble(s));
    setSays('A bubble! It hushes the next snap.');
  };

  const steps = Array.from({ length: rules.steps + 1 }, (_, i) => i);
  const spots = steps.map((i) => stoneAt(rules, i));
  const px = (i: number) => ({ x: spots[i].x * box.w, y: spots[i].y * box.h });
  // From one row up to the next.
  const pitch = (spots[0].y - spots[9].y) * box.h;
  const stone = Math.min(box.w * 0.098, pitch * 0.42);
  const tall = Math.min(pitch * 0.72, box.w * 0.2);
  const sleeper = Math.min(pitch * 0.92, box.w * 0.32);
  const prize = Math.min(box.w * 0.34, pitch * 1.25);
  const bushW = tall * 1.12;
  // The last step is at the edge, and the scale is wider than a stone.
  const goal = { x: Math.min(box.w - prize * 0.5, Math.max(prize * 0.5, px(rules.steps).x)), y: px(rules.steps).y };
  const over = (y: number) => Math.round(y) + 10;
  const snaps = snapsOn(sneak);
  return (
    <View style={[styles.wrap, HOLD_STILL]}>
      <View style={styles.woods} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 ? (
          <>
            <Image source={WOODS_ART} style={{ position: 'absolute', width: box.w, height: box.h }} resizeMode="stretch" />
            {steps.slice(0, -1).map((i) => {
              const { x, y } = px(i);
              const close = trollBy(rules, i) !== null;
              return (
                <View key={i} style={{ position: 'absolute', left: x - stone / 2, top: y - stone / 2, width: stone, height: stone, alignItems: 'center', justifyContent: 'center' }}>
                  {close ? <View style={[styles.close, { width: stone * 1.16, height: stone * 0.96, borderRadius: stone }]} /> : null}
                  <Image source={STONE_ART} style={{ width: stone, height: stone, opacity: i < sneak.at ? 0.6 : 1 }} resizeMode="contain" />
                </View>
              );
            })}
            <Image source={GLOW_ART} style={{ position: 'absolute', left: goal.x - prize * 0.95, top: goal.y - prize * 1.0, width: prize * 1.9, height: prize * 1.9 }} />
            <Image
              source={SCALE_ART}
              accessibilityLabel="The dragon scale"
              style={{ position: 'absolute', left: goal.x - prize * 0.5, top: goal.y - prize * 0.42, width: prize, height: prize * 0.625 }}
              resizeMode="contain"
            />
            {rules.trolls.map((t, i) => {
              const { x, y } = px(t);
              const feet = y - stone * 0.42;
              const pose = stirs === 'all' ? 'awake' : stirs === i ? 'stirs' : 'asleep';
              return (
                <View key={t} style={{ position: 'absolute', left: x - sleeper / 2, top: feet - sleeper * 0.96, zIndex: over(feet) }}>
                  <Sleeper size={sleeper} pose={pose} phase={i} />
                </View>
              );
            })}
            <View
              style={{ position: 'absolute', left: px(sneak.bush).x - bushW / 2, top: px(sneak.bush).y - bushW * 0.52, zIndex: over(px(sneak.bush).y) + 2 }}
            >
              <Image source={BUSH_ART} style={{ width: bushW, height: bushW, opacity: step === sneak.bush ? 0.94 : 1 }} resizeMode="contain" />
            </View>
            <Animated.View
              style={{
                position: 'absolute',
                left: -tall / 2,
                top: -tall * 0.92,
                zIndex: over(px(step).y) + 1,
                transform: [
                  { translateX: walk.interpolate({ inputRange: steps, outputRange: steps.map((i) => px(i).x) }) },
                  { translateY: walk.interpolate({ inputRange: steps, outputRange: steps.map((i) => px(i).y) }) },
                ],
              }}
            >
              <Sprite who={hero} sword={hasSword} action={walking ? 'walk' : 'idle'} size={tall} dir={dir} cycleMs={walking ? 520 : 1900} />
              {sneak.bubble ? <View style={[styles.bubble, { left: -tall * 0.14, top: -tall * 0.1, width: tall * 1.28, height: tall * 1.2, borderRadius: tall }]} /> : null}
              {snapAt !== null ? (
                <Image source={TWIG_ART} style={{ position: 'absolute', left: tall * 0.1, top: -tall * 0.62, width: tall * 0.8, height: tall * 0.8 }} resizeMode="contain" />
              ) : null}
            </Animated.View>
            {thrown ? (
              // In the half of the woods where the hero isn't.
              <View style={[styles.table, { top: box.h * (spots[step].y > 0.5 ? 0.24 : 0.74) - 56 }]} accessible accessibilityLabel={`The die shows ${thrown.die}`}>
                <View style={styles.cloth}>
                  <RollingDie key={thrown.id} value={thrown.die} sides={6} size={74} ms={ROLL_MS} from={-150} />
                </View>
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.says} numberOfLines={2} accessibilityLiveRegion="polite">{says}</Text>
        <View style={styles.row}>
          <View style={styles.row} accessible accessibilityLabel={`${sneak.hush} snaps until the trolls wake up`}>
            {Array.from({ length: sneak.maxHush }, (_, i) => (
              <Text key={i} style={[styles.sleepy, i >= sneak.hush && styles.gone]}>😴</Text>
            ))}
            <Text style={styles.word}>{sneak.hush === 1 ? 'last snap!' : `${sneak.hush} snaps left`}</Text>
          </View>
          <View style={styles.row} accessible accessibilityLabel={`${sneak.sparks} of ${MAX_SPARKS} sparks`}>
            {Array.from({ length: MAX_SPARKS }, (_, i) => (
              <Image key={i} source={SPARK_ART} style={[styles.spark, i >= sneak.sparks && styles.gone]} resizeMode="contain" />
            ))}
          </View>
        </View>
        <View style={styles.moves}>
          <Move id="hide" name="Hide" label={`Hide. ${sneak.hides} left.`} ready={canHide(sneak)} busy={busy} onPress={tapHide} art={<Image source={BUSH_ART} style={styles.art} resizeMode="contain" />}>
            <Text style={styles.small}>{`${sneak.hides} left`}</Text>
          </Move>
          <Move id="roll" name="Roll" label={`Roll the die. ${snaps.join(' or ')} snaps a twig.`} big ready busy={busy} onPress={() => void roll()} art={<SixDie n={5} size={42} />}>
            {snaps.map((n) => (
              <SixDie key={n} n={n} size={19} red />
            ))}
            <Text style={[styles.small, snaps.length > 1 && styles.risky]}>{snaps.length > 1 ? 'snap!' : 'snaps'}</Text>
          </Move>
          <Move id="bubble" name="Bubble" label="Bubble. Hushes one snap. Costs 1 spark." ready={canBubble(sneak)} busy={busy} onPress={tapBubble} art={<Image source={MOVE_ART.shield} style={styles.art} resizeMode="contain" />}>
            <Text style={styles.small}>Costs 1</Text>
            <Image source={SPARK_ART} style={styles.cost} resizeMode="contain" />
          </Move>
        </View>
      </View>
    </View>
  );
}

const SNORE_MS = 520;

function Sleeper({ size, pose, phase }: { size: number; pose: 'asleep' | 'stirs' | 'awake'; phase: number }) {
  const [breath, setBreath] = useState(phase);
  useEffect(() => {
    const timer = setInterval(() => setBreath((n) => n + 1), SNORE_MS + phase * 40);
    return () => clearInterval(timer);
  }, [phase]);
  const cell = pose === 'awake' ? SLEEPER_AWAKE : pose === 'stirs' ? SLEEPER_STIRS : SLEEPER_SNORE[breath % SLEEPER_SNORE.length];
  return (
    <View>
      <View style={[styles.shadow, { left: size * 0.1, bottom: 0, width: size * 0.8, height: size * 0.24, borderRadius: size }]} />
      <View style={{ width: size, height: size, overflow: 'hidden' }}>
        <Image source={SLEEPER_SHEET} style={{ position: 'absolute', left: -cell * size, top: 0, width: size * SLEEPER_COLS, height: size }} resizeMode="stretch" />
      </View>
      <Text style={[styles.zzz, { left: size * 0.78, top: size * (0.1 - 0.05 * (breath % 4)), fontSize: size * 0.22 }]}>
        {pose === 'awake' ? '!!' : pose === 'stirs' ? '?' : 'Zz'}
      </Text>
    </View>
  );
}

type MoveProps = { id: string; name: string; label: string; ready: boolean; busy: boolean; big?: boolean; onPress: () => void; art: ReactNode; children: ReactNode };

function Move({ id, name, label, ready, busy, big, onPress, art, children }: MoveProps) {
  return (
    <View
      {...pressNow(onPress)}
      style={[styles.move, big && styles.big, busy && styles.busy, !ready && styles.off]}
      accessible
      accessibilityRole="button"
      aria-disabled={busy || !ready}
      accessibilityLabel={label}
      testID={`tiptoe-${id}`}
    >
      <View style={styles.inside}>
        {art}
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <View style={styles.under}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#22304A' },
  woods: { flex: 1, overflow: 'hidden' },
  close: { position: 'absolute', backgroundColor: 'rgba(255, 96, 60, 0.75)' },
  bubble: { position: 'absolute', backgroundColor: 'rgba(150, 215, 255, 0.32)', borderWidth: 3, borderColor: 'rgba(225, 245, 255, 0.95)' },
  shadow: { position: 'absolute', backgroundColor: 'rgba(10, 16, 34, 0.45)' },
  zzz: { position: 'absolute', fontFamily: fonts.display, color: colors.white, textShadowColor: colors.ink, textShadowRadius: 4 },
  table: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 5000, pointerEvents: 'none' },
  cloth: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20, 28, 60, 0.72)', borderWidth: 3, borderColor: colors.gold },
  panel: { padding: 8, gap: 6, backgroundColor: colors.cream, borderTopWidth: 4, borderTopColor: colors.gold },
  says: { minHeight: 40, fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20, textAlign: 'center', textAlignVertical: 'center', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  sleepy: { fontSize: 20 },
  gone: { opacity: 0.2 },
  word: { marginLeft: 5, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft },
  spark: { width: 24, height: 24 },
  moves: { flexDirection: 'row', gap: 6 },
  move: { flex: 1, minHeight: 92, borderRadius: 16, borderWidth: 3, borderColor: colors.goldDeep, backgroundColor: colors.white, cursor: 'pointer' },
  big: { flex: 1.35, backgroundColor: '#FFE9A8' },
  busy: { opacity: 0.55 },
  off: { opacity: 0.4, borderColor: colors.border },
  inside: { flex: 1, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  art: { width: 42, height: 42 },
  name: { fontFamily: fonts.displaySemi, fontSize: 17, lineHeight: 21, color: colors.ink },
  under: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20 },
  small: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  risky: { color: '#C02A12' },
  cost: { width: 15, height: 15 },
});
