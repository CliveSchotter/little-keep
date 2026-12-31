import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getClipsReady, playClip, stopClip } from '../../audio/clip';
import { QUESTS } from '../../data/catalog';
import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import { DIE_VOICE, TALE_VOICE } from '../../data/quillVoice';
import { RUN_ART } from '../../data/runArt';
import type { QuestDef, QuestId } from '../../data/types';
import { easier } from '../../game/escapeRun';
import { XP } from '../../game/heroes';
import { luckOf, rollDie } from '../../game/luck';
import { lostTitle, shareOf, type Got } from '../../game/tries';
import { useKidsStore } from '../../store/kidsStore';
import { colors, fonts } from '../../theme/theme';
import { BigButton } from '../BigButton';
import { QuillFace } from '../Quill';
import { BossFight } from './BossFight';
import { DieRoll } from './DieRoll';
import { EscapeRun } from './EscapeRun';
import { HowClose } from './HowClose';
import { HowTo } from './HowTo';
import { JewelMatch } from './JewelMatch';
import { RoadPuzzle } from './RoadPuzzle';
import { RockSlide } from './RockSlide';
import { StrawThieves } from './StrawThieves';
import { Tiptoe } from './Tiptoe';

/** Covers every tab while a quest is played. */
export function QuestGame() {
  const playing = useKidsStore((s) => s.playing);
  const quest = QUESTS.find((q) => q.id === playing);

  // A phone's browser only starts a sound during a tap. The store tells its listeners while the tap that opens the
  // quest is still going, and an effect could come too late.
  useEffect(() => {
    getClipsReady([...Object.values(TALE_VOICE), ...Object.values(DIE_VOICE).flatMap((d) => Object.values(d))]);
    return useKidsStore.subscribe((now, was) => {
      if (now.playing === was.playing) return;
      const tale = now.playing ? TALE_VOICE[now.playing] : undefined;
      if (tale && now.sound) playClip(tale);
      else stopClip();
    });
  }, []);

  // For trying a game without playing up to it, such as /home?play=golem in a browser. It changes nothing in the save.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const id = new URLSearchParams(window.location.search).get('play') as QuestId | null;
    const open = () => id && useKidsStore.getState().started && useKidsStore.getState().tryQuest(id);
    if (useKidsStore.persist.hasHydrated()) open();
    return useKidsStore.persist.onFinishHydration(open);
  }, []);

  const game = playing ? MINI_GAMES[playing] : undefined;
  return quest && game ? <Played key={quest.id} quest={quest} game={game} /> : null;
}

const list = (bits: [number | undefined, string][]) =>
  bits.filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(' · ');

function Played({ quest, game }: { quest: QuestDef; game: MiniGame }) {
  const insets = useSafeAreaInsets();
  const leave = useKidsStore((s) => s.leaveQuest);
  const doQuest = useKidsStore((s) => s.doQuest);
  const trying = useKidsStore((s) => s.trying);
  /** Already finished when it was opened, or only being tried out, so this time it is only for fun. */
  const [forFun] = useState(() => trying || useKidsStore.getState().questsDone.includes(quest.id));
  const sound = useKidsStore((s) => s.sound);
  const toggleSound = useKidsStore((s) => s.toggleSound);
  const [phase, setPhase] = useState<'story' | 'roll' | 'how' | 'play' | 'help' | 'won' | 'lost'>('story');
  const [losses, setLosses] = useState(0);
  const [round, setRound] = useState(0);
  const [roll, setRoll] = useState(rollDie);
  const luck = luckOf(roll);
  const avatar = useKidsStore((s) => s.avatar);
  const saveTry = useKidsStore((s) => s.saveTry);
  /** The best share of the way so far, kept here too because a game that is only tried out isn't saved. */
  const [best, setBest] = useState(() => useKidsStore.getState().bestTries[quest.id] ?? 0);
  const [last, setLast] = useState<{ got: Got; before: number } | null>(null);
  const [golds, setGolds] = useState(0);
  const goldWood = game.kind === 'run' ? golds * game.rules.goldWood : 0;

  /** What Quill says on the card that is open now. */
  const speech = phase === 'story' ? TALE_VOICE[quest.id] : phase === 'roll' ? DIE_VOICE[quest.id]?.[luck] : undefined;
  const switchSound = () => {
    if (sound) stopClip();
    else if (speech) playClip(speech);
    toggleSound();
  };

  /** After the die, the first time round. Where there is no die, the story card tells it. */
  const afterRoll = () => (round ? play() : (stopClip(), setPhase('how')));
  const play = () => {
    stopClip();
    setRound((n) => n + 1);
    setPhase('play');
  };
  /** Quill's die comes first, when the quest has one. */
  const begin = () => {
    if (!game.die) return play();
    const next = rollDie();
    // Starts on the tap, with lute until the die lies still.
    const says = DIE_VOICE[quest.id]?.[luckOf(next)];
    if (says && sound) playClip(says);
    setRoll(next);
    setPhase('roll');
  };
  const win = (found = 0) => {
    setGolds(found);
    if ('lost' in game) saveTry(quest.id, 1);
    setBest(1);
    if (!forFun) doQuest(quest.id, game.kind === 'run' ? found * game.rules.goldWood : 0);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setPhase('won');
  };
  const lose = (got: Got) => {
    setLast({ got, before: best });
    setBest(Math.max(best, shareOf(got)));
    saveTry(quest.id, shareOf(got));
    setLosses((n) => n + 1);
    setPhase('lost');
  };

  const cost = list([[quest.cost.food, 'food'], [quest.cost.wood, 'wood']]);
  const reward = list([[quest.rewardStars, 'stars'], [quest.rewardFood, 'food'], [quest.rewardWood, 'wood'], [XP.quest, 'XP']]);

  return (
    <View style={[styles.cover, { paddingTop: insets.top, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
      <View style={styles.bar}>
        <Text style={styles.name} numberOfLines={2}>{`${quest.emoji} ${quest.name}`}</Text>
        {game.die ? (
          <Pressable
            onPress={switchSound}
            style={styles.leave}
            accessibilityRole="switch"
            accessibilityState={{ checked: sound }}
            accessibilityLabel="Sound"
          >
            <Text style={styles.leaveText}>{sound ? '🔊' : '🔇'}</Text>
          </Pressable>
        ) : null}
        {phase === 'play' ? (
          <Pressable onPress={() => setPhase('help')} style={styles.leave} accessibilityRole="button" accessibilityLabel="How to play">
            <Text style={styles.leaveText}>?</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={leave} style={styles.leave} accessibilityRole="button" accessibilityLabel="Leave the quest">
          <Text style={styles.leaveText}>Leave</Text>
        </Pressable>
      </View>
      <View style={styles.stage}>
        {phase === 'story' || phase === 'roll' || phase === 'how' ? null : game.kind === 'road' ? (
          <RoadPuzzle key={round} game={game} onWin={win} />
        ) : game.kind === 'jewels' ? (
          <JewelMatch key={round} rules={game.rules} luck={luck} losses={losses} onWin={win} onLose={lose} />
        ) : game.kind === 'thieves' ? (
          <StrawThieves key={round} rules={game.rules} luck={luck} losses={losses} active={phase === 'play'} onWin={win} onLose={lose} />
        ) : game.kind === 'slide' ? (
          <RockSlide key={round} rules={game.rules} luck={luck} onWin={win} />
        ) : game.kind === 'boss' ? (
          <BossFight key={round} rules={game.rules} luck={luck} losses={losses} onWin={win} onLose={lose} />
        ) : game.kind === 'tiptoe' ? (
          <Tiptoe key={round} rules={game.rules} luck={luck} losses={losses} onWin={win} onLose={lose} />
        ) : (
          <EscapeRun key={round} rules={easier(game.rules, losses)} active={phase === 'play'} onWin={win} onLose={lose} />
        )}
        {phase === 'play' ? null : (
          <View style={styles.shade}>
            <View style={styles.card}>
              <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
                {phase === 'story' ? (
                  <>
                    {game.die ? <QuillFace width={190} /> : null}
                    <Text style={styles.title}>{quest.name}</Text>
                    {game.die ? <Text style={styles.says}>Old Quill opens the big book and says:</Text> : null}
                    <Text style={styles.text}>{game.story}</Text>
                    {game.die ? null : <HowTo game={game} />}
                    <Text style={styles.note}>
                      {trying ? 'You are trying this one out. It is just for fun and changes nothing in your game.' : forFun ? 'You finished this one, so it is just for fun and costs nothing.' : [`Win: ${reward}`, quest.prize, cost && `You give ${cost}, and only if you win.`].filter(Boolean).join('\n')}
                    </Text>
                  </>
                ) : phase === 'roll' && game.die ? (
                  <DieRoll roll={roll} says={game.die[luck]} luck={luck} next={round ? 'Start' : 'Next'} onStart={afterRoll} />
                ) : phase === 'how' || phase === 'help' ? (
                  <>
                    <Text style={styles.title}>How to play</Text>
                    <HowTo game={game} />
                    <BigButton label={phase === 'how' ? 'Start' : 'Back to the game'} tone="green" onPress={phase === 'how' ? play : () => setPhase('play')} />
                  </>
                ) : phase === 'won' ? (
                  <>
                    <Text style={styles.title}>You did it!</Text>
                    <Text style={styles.text}>{game.won}</Text>
                    {forFun ? null : <Text style={styles.reward}>{[`+ ${reward}`, quest.prize].filter(Boolean).join('\n')}</Text>}
                    {golds ? (
                      <View style={styles.golds} accessible accessibilityLabel={`${golds} golden logs${forFun ? '' : `, ${goldWood} extra wood`}`}>
                        <Image source={RUN_ART.gold.source} style={styles.gold} resizeMode="contain" />
                        <Text style={styles.reward}>{forFun ? `× ${golds}` : `× ${golds}  =  + ${goldWood} wood`}</Text>
                      </View>
                    ) : null}
                    <BigButton label="Done" tone="green" onPress={leave} />
                    <BigButton label="Play again for fun" tone="soft" onPress={begin} />
                  </>
                ) : (
                  <>
                    <Text style={styles.title}>{last ? lostTitle(shareOf(last.got), last.before) : ''}</Text>
                    {last ? <HowClose kind={game.kind} who={game.kind === 'run' ? 'pip' : avatar} got={last.got} best={best} /> : null}
                    <BigButton label="Try again" tone="green" onPress={begin} />
                    <Text style={styles.text}>{'lost' in game ? game.lost : ''}</Text>
                    <Text style={styles.note}>
                      It cost you nothing, and the next try is a bit easier.
                    </Text>
                    <BigButton label="Leave" tone="soft" onPress={leave} />
                  </>
                )}
              </ScrollView>
              {/* Under the text and not in it, so a long tale can't push it out of view. */}
              {phase === 'story' ? <BigButton label={game.die ? 'Roll the die' : 'Start'} tone="green" onPress={begin} style={styles.start} /> : null}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the tabs, below the story cards.
  cover: { ...StyleSheet.absoluteFill, zIndex: 50, backgroundColor: '#5C9E54' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: colors.cream },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 18, lineHeight: 21, color: colors.ink },
  leave: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  leaveText: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.ink },
  stage: { flex: 1, overflow: 'hidden' },
  shade: {
    ...StyleSheet.absoluteFill,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(43, 58, 66, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '100%',
    overflow: 'hidden',
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  start: { marginHorizontal: 20, marginTop: 4, marginBottom: 16 },
  body: { padding: 20, gap: 12 },
  says: { fontFamily: fonts.bodyBold, fontSize: 14, textAlign: 'center', color: colors.inkSoft },
  title: { fontFamily: fonts.display, fontSize: 28, textAlign: 'center', color: colors.ink },
  text: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23, color: colors.ink },
  note: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  golds: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  gold: { width: 40, height: 40 },
  reward: { fontFamily: fonts.displaySemi, fontSize: 18, textAlign: 'center', color: colors.goldInk },
});
