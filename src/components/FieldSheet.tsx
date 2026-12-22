import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FOG_NODES } from '../data/campaign';
import { BUILDINGS, HEROES, QUESTS } from '../data/catalog';
import type { BuildingId, HeroId, QuestId, Resources } from '../data/types';
import { scaleCost } from '../game/economy';
import { buildPlan, isBuildSite, towerIndex, type BuildSite } from '../game/build';
import { currentLevel } from '../game/progress';
import { repairParts, repairWood, type RepairTarget } from '../game/repair';
import { FORT_NAMES } from '../game/world';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';
import { BuildPanel } from './BuildPanel';
import { HeroPortrait } from './HeroPortrait';

export type FieldTarget =
  | 'castle'
  | 'wall'
  | 'farm'
  | 'hut'
  | 'workshop'
  | 'mill'
  | 'lookout'
  | 'mine'
  | 'store'
  | 'pip'
  | 'mira'
  | 'blink'
  | 'nana'
  | 'flag'
  | `woods-${number}`
  | `tower-${number}`;

type Props = {
  target: FieldTarget;
  onClose: () => void;
};

function costText(cost: Partial<Resources>): string {
  return (Object.entries(cost) as [keyof Resources, number][])
    .filter(([, v]) => v)
    .map(([k, v]) => `${v} ${k}`)
    .join(' · ');
}

export function FieldSheet({ target, onClose }: Props) {
  const buildingLevels = useKidsStore((s) => s.buildingLevels);
  const questsDone = useKidsStore((s) => s.questsDone);
  const upgrade = useKidsStore((s) => s.upgrade);
  const feedTower = useKidsStore((s) => s.feedTower);
  const doQuest = useKidsStore((s) => s.doQuest);
  const recruit = useKidsStore((s) => s.recruit);
  const recruited = useKidsStore((s) => s.recruited);
  const workshop = buildingLevels.workshop ?? 0;
  const castle = buildingLevels.castle ?? 1;
  const lookout = buildingLevels.lookout ?? 0;
  const fortLevel = useKidsStore((s) => s.fortLevel ?? 0);
  const towerLevels = useKidsStore((s) => s.towerLevels);
  const buildingHp = useKidsStore((s) => s.buildingHp);
  const towerHp = useKidsStore((s) => s.towerHp);
  const wallHp = useKidsStore((s) => s.wallHp);
  const repair = useKidsStore((s) => s.repair);
  const resources = useKidsStore((s) => s.resources);
  const carryingWood = useKidsStore((s) => s.carryingWood);
  const carryingCoins = useKidsStore((s) => s.carryingCoins);
  const buildingFund = useKidsStore((s) => s.buildingFund);
  const plan = isBuildSite(target)
    ? buildPlan(
        { buildingLevels, towerLevels, fortLevel, resources, carryingWood, carryingCoins, buildingFund },
        target
      )
    : null;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [target]);

  const runUpgrade = (id: BuildingId) => {
    const result = upgrade(id);
    if (result.ok) onClose();
    else setError(result.message);
  };

  const runBuild = (site: BuildSite) => {
    const i = towerIndex(site);
    if (i < 0) {
      runUpgrade(site as BuildingId);
      return;
    }
    const result = feedTower(i);
    if (result.ok) onClose();
    else setError(result.message);
  };

  const runQuest = (id: QuestId) => {
    const result = doQuest(id);
    if (result.ok) onClose();
    else setError(result.message);
  };

  const runRecruit = (id: HeroId) => {
    const result = recruit(id);
    if (result.ok) onClose();
    else setError(result.message);
  };

  const canBreak = target === 'wall' || target.startsWith('tower-') || BUILDINGS.some((b) => b.id === target);
  const repairTarget = canBreak ? (target as RepairTarget) : null;
  const parts = repairTarget
    ? repairParts({ buildingLevels, towerLevels, buildingHp, towerHp, wallHp }, repairTarget)
    : [];
  const repairCost = repairWood(parts);
  const health = parts.reduce((n, p) => n + p.hp, 0);
  const healthMax = parts.reduce((n, p) => n + p.max, 0);

  const runRepair = (id: RepairTarget) => {
    const result = repair(id);
    if (result.done) onClose();
    else setError(result.message);
  };

  let title = '';
  let sentence = '';
  let meta: string | null = null;
  let heroId: HeroId | null = null;
  let raceLine: string | null = null;
  let primary: { label: string; tone: 'gold' | 'green' | 'coral'; onPress: () => void } | null = null;

  const woodsMatch = /^woods-(\d+)$/.exec(target);

  if (plan) {
    title = plan.name;
  } else if (woodsMatch) {
    const node = FOG_NODES[Number(woodsMatch[1])];
    const def = BUILDINGS.find((b) => b.id === 'lookout')!;
    if (!node) {
      title = 'Woods';
      sentence = 'The trees are quiet.';
    } else if (lookout < node.i) {
      title = node.fogTitle;
      sentence = node.lockedSentence;
    } else if (lookout >= def.maxLevel) {
      title = node.cleared === 'well' ? 'Wishing Well' : 'Watch Tower';
      sentence = 'The woods are clear.';
    } else {
      const cost = scaleCost(def.baseCost, Math.max(1, lookout + 1), workshop * 0.08);
      title = node.fogTitle;
      sentence = node.fogSentence;
      meta = `Cost: ${costText(cost)}`;
      primary = { label: 'Build tower', tone: 'gold', onPress: () => runUpgrade('lookout') };
    }
  } else if (target === 'wall') {
    title = 'Palisade';
    meta = fortLevel > 0 ? `${FORT_NAMES[fortLevel]} · lv ${fortLevel}` : null;
    sentence =
      fortLevel > 0
        ? 'The wall gets stronger by itself when all four towers are upgraded.'
        : 'Build a tower on all four corners and the wall goes up by itself.';
  } else if (target === 'store') {
    title = 'Storehouse';
    sentence = 'Dump wood and coins here to empty your back. Everything you build is paid from here and from your back.';
  } else if (target === 'mine') {
    title = 'Gold Mine';
    sentence = 'Chop the pines hiding this vein, then walk in to gather coins.';
  } else if (target === 'flag') {
    const chapter = currentLevel({
      questsDone,
      recruited,
      buildingLevels,
    });
    const preferred = chapter.flagQuest
      ? QUESTS.find((q) => q.id === chapter.flagQuest)
      : undefined;
    const quest =
      preferred && castle >= preferred.unlockCastle && !questsDone.includes(preferred.id)
        ? preferred
        : QUESTS.find((q) => castle >= q.unlockCastle && !questsDone.includes(q.id));
    if (!quest) {
      title = 'Gate';
      sentence = 'All adventures done.';
    } else {
      title = quest.name;
      sentence = quest.blurb;
      meta = `Needs power ${quest.powerNeeded}`;
      primary = { label: 'Go Adventure', tone: 'green', onPress: () => runQuest(quest.id) };
    }
  } else {
    const hero = HEROES.find((h) => h.id === (target as HeroId))!;
    const inParty = recruited.includes(hero.id);
    heroId = hero.id;
    title = `${hero.name} ${hero.title}`;
    raceLine = `${hero.race} · ${hero.role}`;
    sentence = inParty ? hero.presence : hero.blurb;
    meta = `Power ${hero.power}${inParty ? ' · In the party' : ' · Waiting to join'}`;
    if (!inParty) {
      const cost = costText(hero.recruitCost);
      meta = `${meta}${cost ? ` · ${cost}` : ' · Free friend'}`;
      primary = {
        label: `Recruit ${hero.name}`,
        tone: 'coral',
        onPress: () => runRecruit(hero.id),
      };
    }
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close sheet"
      />
      <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetBody} accessibilityViewIsModal>
        <View style={styles.handle} />
        {heroId ? (
          <View style={styles.heroRow}>
            <HeroPortrait id={heroId} size={88} selected />
            <View style={styles.heroCopy}>
              <Text style={styles.title}>{title}</Text>
              {raceLine ? <Text style={styles.race}>{raceLine}</Text> : null}
              {meta ? <Text style={styles.meta}>{meta}</Text> : null}
            </View>
          </View>
        ) : (
          <>
            <Text style={styles.title}>{title}</Text>
            {meta ? <Text style={styles.meta}>{meta}</Text> : null}
          </>
        )}
        {plan ? <BuildPanel plan={plan} onBuild={() => runBuild(plan.site)} /> : <Text style={styles.sentence}>{sentence}</Text>}
        {repairCost ? <Text style={styles.meta}>{`Health ${health} of ${healthMax}`}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {repairTarget && repairCost ? (
          <BigButton label={`Repair · ${repairCost} wood`} tone="green" onPress={() => runRepair(repairTarget)} />
        ) : null}
        {primary ? (
          <BigButton label={primary.label} tone={primary.tone} onPress={primary.onPress} />
        ) : null}
        <BigButton label="Close" tone="soft" onPress={onClose} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    zIndex: 20,
    pointerEvents: 'box-none',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(43, 58, 66, 0.28)',
  },
  sheet: {
    backgroundColor: colors.cream,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 2,
    borderColor: colors.border,
    flexGrow: 0,
    maxHeight: '100%',
  },
  sheetBody: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 18, gap: 10 },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginBottom: 4,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroCopy: { flex: 1, gap: 4 },
  title: {
    fontFamily: fonts.display,
    fontSize: 24,
    color: colors.ink,
  },
  race: {
    fontFamily: fonts.displayMed,
    fontSize: 15,
    color: colors.meadowDeep,
  },
  meta: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.inkSoft,
  },
  sentence: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  error: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.coral,
  },
});
