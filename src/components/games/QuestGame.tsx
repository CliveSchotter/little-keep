import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QUESTS } from '../../data/catalog';
import { MINI_GAMES, type MiniGame } from '../../data/miniGames';
import type { QuestDef } from '../../data/types';
import { easier } from '../../game/escapeRun';
import { XP } from '../../game/heroes';
import { useKidsStore } from '../../store/kidsStore';
import { colors, fonts } from '../../theme/theme';
import { BigButton } from '../BigButton';
import { EscapeRun } from './EscapeRun';
import { RoadPuzzle } from './RoadPuzzle';

/** Covers every tab while a quest is played. */
export function QuestGame() {
  const playing = useKidsStore((s) => s.playing);
  const quest = QUESTS.find((q) => q.id === playing);
  const game = playing ? MINI_GAMES[playing] : undefined;
  return quest && game ? <Played key={quest.id} quest={quest} game={game} /> : null;
}

const list = (bits: [number | undefined, string][]) =>
  bits.filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(' · ');

function Played({ quest, game }: { quest: QuestDef; game: MiniGame }) {
  const insets = useSafeAreaInsets();
  const leave = useKidsStore((s) => s.leaveQuest);
  const doQuest = useKidsStore((s) => s.doQuest);
  /** Already finished when it was opened, so this time it is only for fun. */
  const [forFun] = useState(() => useKidsStore.getState().questsDone.includes(quest.id));
  const [phase, setPhase] = useState<'story' | 'play' | 'won' | 'lost'>('story');
  const [losses, setLosses] = useState(0);
  const [round, setRound] = useState(0);

  const play = () => {
    setRound((n) => n + 1);
    setPhase('play');
  };
  const win = () => {
    if (!forFun) doQuest(quest.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setPhase('won');
  };
  const lose = () => {
    setLosses((n) => n + 1);
    setPhase('lost');
  };

  const cost = list([[quest.cost.food, 'food'], [quest.cost.wood, 'wood']]);
  const reward = list([[quest.rewardStars, 'stars'], [quest.rewardFood, 'food'], [quest.rewardWood, 'wood'], [XP.quest, 'XP']]);

  return (
    <View style={[styles.cover, { paddingTop: insets.top, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
      <View style={styles.bar}>
        <Text style={styles.name} numberOfLines={1}>{`${quest.emoji} ${quest.name}`}</Text>
        <Pressable onPress={leave} style={styles.leave} accessibilityRole="button" accessibilityLabel="Leave the quest">
          <Text style={styles.leaveText}>Leave</Text>
        </Pressable>
      </View>
      <View style={styles.stage}>
        {phase === 'story' ? null : game.kind === 'road' ? (
          <RoadPuzzle key={round} game={game} onWin={win} />
        ) : (
          <EscapeRun key={round} rules={easier(game.rules, losses)} active={phase === 'play'} onWin={win} onLose={lose} />
        )}
        {phase === 'play' ? null : (
          <View style={styles.shade}>
            <ScrollView style={styles.card} contentContainerStyle={styles.body}>
              {phase === 'story' ? (
                <>
                  <Text style={styles.title}>{quest.name}</Text>
                  <Text style={styles.text}>{game.story}</Text>
                  <Text style={styles.text}>{game.how}</Text>
                  <Text style={styles.note}>
                    {forFun ? 'You finished this one, so it is just for fun and costs nothing.' : `Win: ${reward}\nYou give ${cost}, and only if you win.`}
                  </Text>
                  <BigButton label="Start" tone="green" onPress={play} />
                </>
              ) : phase === 'won' ? (
                <>
                  <Text style={styles.title}>You did it!</Text>
                  <Text style={styles.text}>{game.won}</Text>
                  {forFun ? null : <Text style={styles.reward}>{`+ ${reward}`}</Text>}
                  <BigButton label="Done" tone="green" onPress={leave} />
                  <BigButton label="Play again for fun" tone="soft" onPress={play} />
                </>
              ) : (
                <>
                  <Text style={styles.title}>Caught!</Text>
                  <Text style={styles.text}>{game.kind === 'run' ? game.lost : ''}</Text>
                  <Text style={styles.note}>It cost you nothing. The trolls are a bit slower this time.</Text>
                  <BigButton label="Try again" tone="green" onPress={play} />
                  <BigButton label="Leave" tone="soft" onPress={leave} />
                </>
              )}
            </ScrollView>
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
  name: { flex: 1, fontFamily: fonts.display, fontSize: 20, color: colors.ink },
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
    flexGrow: 0,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
  },
  body: { padding: 20, gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 28, textAlign: 'center', color: colors.ink },
  text: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23, color: colors.ink },
  note: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  reward: { fontFamily: fonts.displaySemi, fontSize: 18, textAlign: 'center', color: colors.goldInk },
});
