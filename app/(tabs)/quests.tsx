import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { BigButton } from '../../src/components/BigButton';
import { Bubble } from '../../src/components/Bubble';
import { CostRow } from '../../src/components/CostRow';
import { Shell } from '../../src/components/Shell';
import { Toast } from '../../src/components/Toast';
import { TopBar } from '../../src/components/TopBar';
import { QUESTS } from '../../src/data/catalog';
import { MINI_GAMES } from '../../src/data/miniGames';
import { XP, partyPower } from '../../src/game/heroes';
import { withBonus } from '../../src/game/perks';
import { mapReached } from '../../src/game/progress';
import { questBlock, questCost } from '../../src/game/quests';
import type { QuestId } from '../../src/data/types';
import { useKidsStore } from '../../src/store/kidsStore';
import { colors, fonts } from '../../src/theme/theme';

export default function QuestsScreen() {
  const insets = useSafeAreaInsets();
  const castle = useKidsStore((s) => s.buildingLevels.castle);
  const questsDone = useKidsStore((s) => s.questsDone);
  const startQuest = useKidsStore((s) => s.startQuest);
  const reset = useKidsStore((s) => s.reset);
  const lastMessage = useKidsStore((s) => s.lastMessage);
  const power = useKidsStore((s) => partyPower(s.recruited, s.heroXp));

  const snap = useKidsStore(
    useShallow((s) => ({
      resources: s.resources,
      carryingWood: s.carryingWood,
      carryingCoins: s.carryingCoins,
      recruited: s.recruited,
      heroXp: s.heroXp,
      questsDone: s.questsDone,
      levelsSeen: s.levelsSeen,
      buildingLevels: s.buildingLevels,
    }))
  );
  /** The quest that was tapped but can't start yet. Its card says why until that changes. */
  const [tried, setTried] = useState<QuestId | null>(null);

  const reached = useKidsStore((s) => mapReached(s));
  // What is still to do comes first, and the newest of it on top.
  const available = QUESTS.filter((q) => questsDone.includes(q.id) || (reached >= q.fromMap && (q.onField || castle >= q.unlockCastle)))
    .map((q) => ({ q, rank: questsDone.includes(q.id) ? 0 : q.fromMap }))
    .sort((a, b) => b.rank - a.rank)
    .map(({ q }) => q);

  return (
    <Shell>
      <View style={{ paddingTop: insets.top + 8 }}>
        <TopBar />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Quests</Text>
        <Text style={styles.sub}>
          Party power {power}. Shoo trolls and ogres — never slay them. Old Quill, by the red flag on Home, has the next one too.
        </Text>

        {available.map((q) => {
          const done = questsDone.includes(q.id);
          const block = tried === q.id ? questBlock(snap, q) : null;
          const rewardBits = [`${q.rewardStars} stars`];
          if (q.rewardFood) rewardBits.push(`${q.rewardFood} food`);
          if (q.rewardWood) rewardBits.push(`${q.rewardWood} wood`);
          rewardBits.push(`${withBonus(XP.quest, snap.buildingLevels)} XP`);
          if (q.prize) rewardBits.push(q.prize);
          return (
            <Bubble key={q.id} style={done ? styles.doneCard : undefined}>
              <View style={styles.head}>
                <View style={[styles.badge, done && styles.badgeDone]}>
                  <Text style={styles.badgeGlyph}>{q.emoji}</Text>
                </View>
                <View style={styles.copy}>
                  <Text style={styles.name}>{q.name}</Text>
                  <Text style={styles.blurb}>{q.blurb}</Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {q.onField ? '' : `Needs power ${q.powerNeeded} · `}Reward {rewardBits.join(' · ')}
              </Text>
              {done || q.onField ? null : (
                <View style={styles.cost}>
                  <CostRow cost={questCost(snap, q)} />
                </View>
              )}
              {block ? <Text style={styles.block}>{block}</Text> : null}
              {done ? (
                <>
                  <Text style={styles.done}>Finished — the keep is safer</Text>
                  {MINI_GAMES[q.id] ? (
                    <BigButton label="Play again for fun" tone="soft" onPress={() => startQuest(q.id)} style={{ marginTop: 10 }} />
                  ) : null}
                </>
              ) : (
                <BigButton
                  label={q.onField ? 'Show me on Home' : MINI_GAMES[q.id] ? 'Play' : 'Go Adventure'}
                  tone="green"
                  onPress={() => {
                    if (q.onField) {
                      router.navigate('/home');
                      return;
                    }
                    setTried(startQuest(q.id).ok ? null : q.id);
                  }}
                  style={{ marginTop: 10 }}
                />
              )}
            </Bubble>
          );
        })}

        <BigButton label="Start Over" tone="soft" onPress={reset} style={{ marginTop: 8 }} />
      </ScrollView>
      <Toast message={lastMessage} />
    </Shell>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  sub: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.inkSoft,
    marginBottom: 12,
    lineHeight: 21,
  },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(242, 193, 78, 0.28)',
    borderWidth: 2,
    borderColor: colors.goldDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: {
    backgroundColor: 'rgba(111, 191, 115, 0.28)',
    borderColor: colors.meadowDeep,
  },
  badgeGlyph: { fontSize: 26 },
  copy: { flex: 1 },
  name: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink },
  blurb: { fontFamily: fonts.body, fontSize: 15, color: colors.ink, marginTop: 4 },
  meta: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.inkSoft, marginTop: 10 },
  cost: { marginTop: 10 },
  block: { marginTop: 10, fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: '#B8431F' },
  done: {
    marginTop: 10,
    fontFamily: fonts.displayMed,
    fontSize: 16,
    color: colors.meadowDeep,
  },
  doneCard: {
    borderColor: 'rgba(62, 154, 74, 0.35)',
  },
});
