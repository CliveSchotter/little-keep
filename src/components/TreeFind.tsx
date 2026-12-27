import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { clipsAwake, getClipsReady, playClip, stopClip, wakeClipsOnTouch } from '../audio/clip';
import { CARD_ART, CARD_TALL, WOOD_DIE_ART } from '../data/findArt';
import { FIND_VOICE } from '../data/quillVoice';
import { CARD_NAME, FIND_COINS, WOOD_DIE, cardOf, creatureOf, type Find, type FindCard } from '../game/chopLuck';
import { monsterHp } from '../game/monsters';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';

/** Quill's clips open with this much lute, see LEAD_DIE in scripts/build-quill-voice.py. */
const ROLL_MS = 1300;
const FLICKER_MS = 110;
const FLIP_MS = 420;
const DIE = 84;
const GAP = 8;
const MAX_CARD = 300;
/** Past this many hearts there is a number. */
const MAX_HEARTS = 5;

/** The painted part of a card without its frame, in a box of its own. */
function Picture({ card, w, h }: { card: FindCard; w: number; h: number }) {
  // A piece 420 of the card's 600 wide, that ends just above the ribbon at 590.
  const full = (w * 600) / 420;
  const top = 590 / 600 - h / full;
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Image source={CARD_ART[card]} style={{ position: 'absolute', left: -full * 0.15, top: -full * top, width: full, height: full * CARD_TALL }} />
    </View>
  );
}

/** How strong the creature is, or how much was found, in pictures. */
function Plaque({ find, map, size }: { find: Find; map: number; size: number }) {
  const style = [styles.plaqueText, { fontSize: size, lineHeight: size * 1.35 }];
  if (find === 'creature') {
    const hp = monsterHp(creatureOf(map), map);
    return <Text style={style}>{hp <= MAX_HEARTS ? '❤️'.repeat(hp) : `❤️ ${hp}`}</Text>;
  }
  return find === 'nothing' ? null : <Text style={style}>{`🪙 ${FIND_COINS[find]}`}</Text>;
}

/** A card comes up without a tap, so the field has the player's earlier taps wake Old Quill for it. */
export function useCardVoice() {
  useEffect(wakeClipsOnTouch, []);
}

type Props = { /** The side that will land up. */ side: number; map: number; onDone: () => void };

/**
 * A fallen tree that hides something, for players who can't read yet: a card lies face down under the six pictures it can
 * be, a tap rolls the picture die, and the card turns over. Old Quill says it aloud.
 */
export function TreeFind({ side, map, onDone }: Props) {
  const [stage, setStage] = useState<'ask' | 'roll' | 'found'>('ask');
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(0);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [spin] = useState(() => new Animated.Value(0));
  const [flip] = useState(() => new Animated.Value(0));
  const [beat] = useState(() => new Animated.Value(0));
  const find = WOOD_DIE[side];
  const card = cardOf(find, map);

  useEffect(() => {
    getClipsReady([FIND_VOICE.ask, FIND_VOICE[card]]);
    // This card comes without a tap, so on an iPhone he only speaks here once a tap has woken him.
    if (useKidsStore.getState().sound && clipsAwake()) playClip(FIND_VOICE.ask);
    return stopClip;
  }, [card]);

  useEffect(() => {
    if (stage === 'roll') return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 480, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(beat, { toValue: 0, duration: 480, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [stage, beat]);

  useEffect(() => {
    if (stage !== 'roll') return;
    const flicker = setInterval(() => setUp((n) => (n + 1) % WOOD_DIE.length), FLICKER_MS);
    const tumble = Animated.timing(spin, { toValue: 1, duration: ROLL_MS, easing: Easing.out(Easing.quad), useNativeDriver: false });
    let turn: Animated.CompositeAnimation | undefined;
    tumble.start(({ finished }) => {
      if (!finished) return;
      clearInterval(flicker);
      setUp(side);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      const half = (toValue: number) => Animated.timing(flip, { toValue, duration: FLIP_MS / 2, easing: Easing.linear, useNativeDriver: false });
      turn = half(1);
      turn.start(({ finished: edge }) => {
        if (!edge) return;
        setOpen(true);
        turn = half(2);
        turn.start(({ finished: flat }) => flat && setStage('found'));
      });
    });
    return () => {
      clearInterval(flicker);
      tumble.stop();
      turn?.stop();
    };
  }, [stage, side, spin, flip]);

  const roll = () => {
    if (stage !== 'ask') return;
    // In the tap, so an iPhone lets him speak. He names the card when the die lies still.
    if (useKidsStore.getState().sound) playClip(FIND_VOICE[card]);
    setStage('roll');
  };
  const go = stage === 'ask' ? roll : stage === 'found' ? onDone : undefined;

  const found = stage === 'found';
  const small = Math.min(54, (Math.min(room.w, 420) - 24 - GAP * 5) / 6);
  const cardW = Math.max(0, Math.min(MAX_CARD, room.w - 40, (room.h - small * 1.2 - DIE - 74) / CARD_TALL));
  const pulse = beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <View style={styles.shade} onLayout={(e) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {room.h > 0 ? (
        <>
          <View style={styles.sides}>
            {WOOD_DIE.map((f, i) => {
              const lit = stage === 'ask' ? false : i === up;
              return (
                <View key={i} style={[styles.side, lit && styles.sideLit, open && i !== side && styles.sideOut]}>
                  <Picture card={cardOf(f, map)} w={small - 6} h={small * 1.2 - 6} />
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={go}
            disabled={!go}
            accessibilityRole="button"
            accessibilityLabel={open ? `You found: ${CARD_NAME[card]}` : 'Something is hiding in this tree. Roll the die.'}
          >
            <Animated.View
              style={{
                width: cardW,
                height: cardW * CARD_TALL,
                transform: [
                  { rotate: stage === 'ask' ? beat.interpolate({ inputRange: [0, 1], outputRange: ['-1.5deg', '1.5deg'] }) : '0deg' },
                  { scaleX: flip.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 0.02, 1] }) },
                ],
              }}
            >
              {/* Both faces are up from the start, or a browser shows a gap while the second one loads. */}
              <Image source={CARD_ART.back} style={[styles.face, { opacity: open ? 0 : 1 }]} />
              <Image source={CARD_ART[card]} style={[styles.face, { opacity: open ? 1 : 0 }]} />
              {open ? (
                <>
                  <View style={[styles.line, { top: '72%', height: '10.5%' }]}>
                    <Text style={[styles.name, { fontSize: cardW * 0.115, lineHeight: cardW * 0.14 }]}>{CARD_NAME[card]}</Text>
                  </View>
                  <View style={[styles.line, { top: '86%', height: '9.2%' }]}>
                    <Plaque find={find} map={map} size={cardW * 0.075} />
                  </View>
                </>
              ) : null}
            </Animated.View>
          </Pressable>

          <Pressable
            onPress={go}
            disabled={!go}
            accessibilityRole="button"
            accessibilityLabel={found ? (find === 'creature' ? 'Fight' : 'Go on') : 'Roll the die'}
            style={styles.under}
          >
            {open ? (
              <Animated.View style={[styles.go, find === 'creature' && styles.goFight, { opacity: found ? 1 : 0, transform: [{ scale: pulse }] }]}>
                <Text style={styles.goGlyph}>{find === 'creature' ? '⚔️' : '✔'}</Text>
              </Animated.View>
            ) : (
              <Animated.View
                style={{
                  width: DIE,
                  height: DIE,
                  transform: [
                    { translateY: spin.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 0.88, 1], outputRange: [0, -70, 0, -28, 0, 0] }) },
                    { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] }) },
                    { scale: stage === 'ask' ? pulse : 1 },
                  ],
                }}
              >
                <Image source={WOOD_DIE_ART} style={styles.face} />
                <View style={styles.dieFace}>
                  {stage === 'ask' ? <Text style={styles.ask}>?</Text> : <Picture card={cardOf(WOOD_DIE[up], map)} w={DIE * 0.66} h={DIE * 0.66} />}
                </View>
              </Animated.View>
            )}
            {stage === 'ask' ? (
              <Animated.Text style={[styles.hand, { transform: [{ translateY: beat.interpolate({ inputRange: [0, 1], outputRange: [8, -4] }) }] }]}>👆</Animated.Text>
            ) : null}
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shade: {
    ...StyleSheet.absoluteFill,
    zIndex: 45,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(14, 22, 30, 0.72)',
  },
  sides: { flexDirection: 'row', gap: GAP },
  side: { borderRadius: 10, borderWidth: 3, borderColor: '#B98A3A', overflow: 'hidden', backgroundColor: colors.cream },
  sideLit: { borderColor: '#FFF3A6', transform: [{ scale: 1.18 }], zIndex: 2 },
  sideOut: { opacity: 0.35 },
  face: { position: 'absolute', width: '100%', height: '100%' },
  line: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.display, color: '#4A2408' },
  plaqueText: { fontFamily: fonts.display, color: '#FFE9A8' },
  under: { width: DIE + 60, height: DIE + 8, alignItems: 'center', justifyContent: 'center' },
  dieFace: { ...StyleSheet.absoluteFill, bottom: 2, alignItems: 'center', justifyContent: 'center' },
  ask: { fontFamily: fonts.display, fontSize: 44, lineHeight: 52, color: '#8A5A2B' },
  hand: { position: 'absolute', right: 0, bottom: -10, fontSize: 38, lineHeight: 46, pointerEvents: 'none' },
  go: {
    width: DIE,
    height: DIE,
    borderRadius: DIE / 2,
    borderWidth: 5,
    borderColor: colors.cream,
    backgroundColor: colors.meadow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goFight: { backgroundColor: colors.coral },
  goGlyph: { fontFamily: fonts.display, fontSize: 38, lineHeight: 48, color: colors.white },
});
