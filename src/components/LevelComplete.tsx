import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LAND_END, LEVELS } from '../data/campaign';
import { NOTHING_BUILT } from '../data/catalog';
import { STORY_ART } from '../data/storyArt';
import { siteArt } from '../data/buildingArt';
import { newOnMap } from '../game/build';
import { XP } from '../game/heroes';
import { withBonus } from '../game/perks';
import { landData } from '../game/town';
import { newFoeOn } from '../game/tricks';
import { MONSTER_FACE } from '../data/actorArt';
import { monsterOf } from '../game/monsters';
import { currentLevel, levelGoals, levelsCleared } from '../game/progress';
import { SCENE_AFTER, sceneDue } from '../game/scenes';
import { swordText } from '../game/sword';
import { useShallow } from 'zustand/react/shallow';
import { takenAlong, useKidsStore, useProgress } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';
import { GoalLine } from './GoalLine';

const SWORD_ART = require('../../assets/game/story/sword-glow.webp') as number;

/** Leaves a moment to see the tower or friend that finished the level. */
const SHOW_AFTER_MS = 900;

/** Covers every tab when the story moves: how the map ended, then what the next one is about. Also opens the game. */
export function LevelComplete() {
  const started = useKidsStore((s) => s.started);
  const introSeen = useKidsStore((s) => s.introSeen);
  const seeLevels = useKidsStore((s) => s.seeLevels);
  const snap = useProgress();
  // Shown on the card, so nobody fears for what they have gathered.
  const loot = useKidsStore(
    useShallow((s) => {
      const { food, wood, coins } = takenAlong(s);
      return { food, wood: wood + s.carryingWood, coins: coins + s.carryingCoins };
    })
  );
  const won = levelsCleared(snap) > snap.levelsSeen;
  const playing = useKidsStore((s) => s.playing);
  const scene = useKidsStore((s) => s.scene);
  const sceneSeenAt = useKidsStore((s) => s.sceneSeenAt);
  // A map with an ending scene shows it first.
  const sceneFirst = Boolean(scene) || Boolean(sceneDue({ ...snap, started, playing, scene, sceneSeenAt }));
  const due = started && !playing && !sceneFirst && (won || !introSeen);
  const [open, setOpen] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!due) return;
    const t = setTimeout(
      () => {
        setOpen(true);
        if (won) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        pop.setValue(0);
        Animated.spring(pop, { toValue: 1, friction: 6, tension: 60, useNativeDriver: false }).start();
      },
      won ? SHOW_AFTER_MS : 250
    );
    return () => {
      clearTimeout(t);
      setOpen(false);
    };
  }, [due, won, pop]);

  if (!due || !open) return null;

  const played = currentLevel(snap);
  const next = won ? LEVELS[snap.levelsSeen + 1] : snap.levelsSeen < LEVELS.length ? played : undefined;
  const opens = next && newOnMap(next.n);
  const foe = next && newFoeOn(next.n);
  // The next map starts on empty land, with nothing counted yet.
  const fresh = won ? { ...snap, raidsShooed: 0, spotStage: 0, revealedMines: [], buildingLevels: { ...NOTHING_BUILT, castle: 1 } } : snap;

  return (
    <View style={styles.cover} accessibilityViewIsModal>
      <Animated.View
        style={[styles.card, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
          {won ? (
            <>
              <Text style={styles.title}>{`⭐ Level ${played.n} complete!`}</Text>
              <Image source={STORY_ART[played.pic][1]} style={styles.pic} resizeMode="contain" />
              <Text style={styles.story}>{played.ending}</Text>
              <Text style={styles.up}>{`+${withBonus(XP.map, snap.buildingLevels)} XP for everyone in the party`}</Text>
              {SCENE_AFTER[played.n] === 'stone' ? (
                <View style={styles.opens}>
                  <Image source={SWORD_ART} style={styles.swordArt} resizeMode="contain" />
                  <View style={styles.opensCopy}>
                    <Text style={styles.up}>{`The Keeper's Sword is yours: ${swordText().name}`}</Text>
                    <Text style={styles.opensText}>{swordText().text}</Text>
                  </View>
                </View>
              ) : null}
            </>
          ) : null}
          {next ? (
            <View style={[styles.block, styles.next]}>
              {won ? null : <Image source={STORY_ART[next.pic][0]} style={styles.pic} resizeMode="contain" />}
              <Text style={styles.up}>{won ? `Next: Level ${next.n}` : `Level ${next.n}`}</Text>
              <Text style={styles.name}>{next.name}</Text>
              <Text style={styles.story}>{next.story}</Text>
              {won ? (
                <Text style={styles.opensText}>{`A new land: ${landData(next.n).name}. You build a new town here. Your heroes, their levels and their skills come along.`}</Text>
              ) : null}
              {won ? (
                <Text style={styles.along}>{`You take along: 🪵 ${Math.floor(loot.wood)} wood, 🪙 ${Math.floor(loot.coins)} gold, 🍎 ${Math.floor(loot.food)} food`}</Text>
              ) : null}
              {levelGoals(next, fresh).map((goal) => (
                <GoalLine key={goal.id} goal={goal} />
              ))}
              {opens ? (
                <View style={styles.opens}>
                  <Image source={siteArt(opens.id, 1)} style={styles.opensArt} resizeMode="contain" />
                  <View style={styles.opensCopy}>
                    <Text style={styles.up}>{`New to build: ${opens.name}`}</Text>
                    <Text style={styles.opensText}>{opens.blurb}</Text>
                  </View>
                </View>
              ) : null}
              {foe ? (
                <View style={styles.opens}>
                  <Image source={MONSTER_FACE[foe]} style={styles.foeArt} resizeMode="contain" />
                  <View style={styles.opensCopy}>
                    <Text style={styles.up}>{`New enemy: ${monsterOf({ kind: foe }).many.toLowerCase()}`}</Text>
                    <Text style={styles.opensText}>{monsterOf({ kind: foe }).news}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <Text style={styles.story}>{LAND_END}</Text>
          )}
        </ScrollView>
        {/* Under the text and not in it, so it is always in view. */}
        <BigButton
          label={next ? `Start level ${next.n}` : 'Keep playing'}
          tone="green"
          style={styles.button}
          onPress={() => {
            seeLevels();
            router.navigate('/home');
          }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  opens: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  opensArt: { width: 84, height: 84 },
  swordArt: { width: 44, height: 72, marginHorizontal: 12 },
  foeArt: { width: 64, height: 64, marginHorizontal: 10 },
  opensCopy: { flex: 1, gap: 2 },
  opensText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.ink },
  along: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: colors.ink },
  cover: {
    ...StyleSheet.absoluteFill,
    zIndex: 60,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(43, 58, 66, 0.6)',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '100%',
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  body: { padding: 20, gap: 12 },
  pic: { width: '100%', height: 130 },
  story: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 30, textAlign: 'center', color: colors.ink },
  block: { gap: 6 },
  name: { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.ink },
  next: { borderRadius: 18, padding: 14, backgroundColor: 'rgba(242, 193, 78, 0.25)' },
  up: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  scroll: { flexGrow: 0, flexShrink: 1 },
  button: { marginHorizontal: 20, marginTop: 4, marginBottom: 16 },
});
