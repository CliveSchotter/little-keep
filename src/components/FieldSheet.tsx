import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BUILDINGS, HEROES, QUESTS } from '../data/catalog';
import { MINI_GAMES } from '../data/miniGames';
import type { HeroId, QuestId, Resources } from '../data/types';
import { buildPlan, isBuildSite, type BuildSite, type CostLine } from '../game/build';
import { currentLevel, mapReached } from '../game/progress';
import { questCost } from '../game/quests';
import { heroPower } from '../game/heroes';
import { woodHeals } from '../game/perks';
import { repairParts, repairWood, type RepairTarget } from '../game/repair';
import { nextWall, WALL_MAX_RANK, WALL_NAMES, WALL_POWERS } from '../game/walls';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { QUILL_ART } from '../data/questArt';
import { BigButton } from './BigButton';
import { BuildPanel } from './BuildPanel';
import { CostRow } from './CostRow';
import { HeroGrowth } from './HeroLevel';
import { HeroPortrait } from './HeroPortrait';

export type FieldTarget = BuildSite | HeroId | 'wall' | 'mine' | 'store' | 'flag';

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
  const startQuest = useKidsStore((s) => s.startQuest);
  const recruit = useKidsStore((s) => s.recruit);
  const recruited = useKidsStore((s) => s.recruited);
  const heroXp = useKidsStore((s) => s.heroXp);
  const castle = buildingLevels.castle ?? 1;
  const levelsSeen = useKidsStore((s) => s.levelsSeen);
  const spotStage = useKidsStore((s) => s.spotStage);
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
  const revealedMines = useKidsStore((s) => s.revealedMines);
  const outposts = useKidsStore((s) => s.outposts);
  const plan = isBuildSite(target)
    ? buildPlan(
        { buildingLevels, towerLevels, fortLevel, resources, carryingWood, carryingCoins, buildingFund, levelsSeen, revealedMines, outposts, towerHp },
        target
      )
    : null;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [target]);

  const runQuest = (id: QuestId) => {
    const result = startQuest(id);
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
    ? repairParts({ buildingLevels, towerLevels, buildingHp, towerHp, wallHp, outposts }, repairTarget)
    : [];
  const repairCost = repairWood(parts, woodHeals(buildingLevels));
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
  let cost: CostLine[] = [];
  let heroId: HeroId | null = null;
  let raceLine: string | null = null;
  let primary: { label: string; tone: 'gold' | 'green' | 'coral'; onPress: () => void } | null = null;

  if (plan) {
    title = plan.name;
  } else if (target === 'wall') {
    const next = nextWall({ buildingLevels, towerLevels, fortLevel, levelsSeen });
    const name = WALL_NAMES[fortLevel] || 'camp wall';
    title = name[0].toUpperCase() + name.slice(1);
    meta = fortLevel > 0 ? `Wall ${fortLevel} of ${WALL_MAX_RANK}` : null;
    const power = WALL_POWERS[fortLevel];
    sentence = `${power ? `${power} ` : ''}${next ? `Next: the ${next.name}. ${next.text} The wall costs nothing and changes by itself.` : 'This wall is as strong as it gets.'}`;
  } else if (target === 'store') {
    title = 'Storage Hall';
    meta = `Inside: ${resources.wood} wood · ${resources.coins} coins`;
    sentence = 'Stand on the square in front to empty your back. Every square in the camp fills from here and from your back.';
  } else if (target === 'mine') {
    title = 'Gold Mine';
    sentence = 'Walk up to it and stand still to dig for coins. Then carry them to the Storage Hall.';
  } else if (target === 'flag') {
    const chapter = currentLevel({ levelsSeen });
    const open = QUESTS.filter((q) => mapReached({ levelsSeen }) >= q.fromMap && !q.onField && !questsDone.includes(q.id));
    const preferred = chapter.flagQuest
      ? QUESTS.find((q) => q.id === chapter.flagQuest)
      : undefined;
    const quest = preferred && open.includes(preferred) ? preferred : open.find((q) => castle >= q.unlockCastle);
    if (!quest) {
      title = 'Old Quill';
      sentence = chapter.winSpot && spotStage < 2 ? chapter.map.spot!.hints[spotStage] : '"No side quest now," says Old Quill, and turns a page. "Come back on the next level."';
    } else {
      title = quest.name;
      sentence = quest.blurb;
      meta = `A side quest from Old Quill · Needs power ${quest.powerNeeded}`;
      cost = questCost({ resources, carryingWood, carryingCoins }, quest);
      primary = { label: MINI_GAMES[quest.id] ? 'Play' : 'Go Adventure', tone: 'green', onPress: () => runQuest(quest.id) };
    }
  } else {
    const hero = HEROES.find((h) => h.id === (target as HeroId))!;
    const inParty = recruited.includes(hero.id);
    heroId = hero.id;
    title = `${hero.name} ${hero.title}`;
    raceLine = `${hero.race} · ${hero.role}`;
    sentence = inParty ? hero.presence : hero.blurb;
    meta = `Power ${heroPower(hero.id, heroXp[hero.id])}${inParty ? ' · In the party' : ' · Waiting to join'}`;
    if (!inParty && mapReached({ levelsSeen }) < hero.fromMap) {
      meta = `Power ${hero.power} · Joins later in the story`;
    } else if (!inParty) {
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
            {target === 'flag' ? <Image source={QUILL_ART} style={styles.quill} resizeMode="contain" /> : null}
            <Text style={styles.title}>{title}</Text>
            {meta ? <Text style={styles.meta}>{meta}</Text> : null}
          </>
        )}
        {plan ? <BuildPanel plan={plan} wall={fortLevel} /> : <Text style={styles.sentence}>{sentence}</Text>}
        {cost.length ? <CostRow cost={cost} /> : null}
        {heroId && recruited.includes(heroId) ? <HeroGrowth id={heroId} /> : null}
        {repairCost ? <Text style={styles.meta}>{`Health ${Math.ceil(health)} of ${healthMax}`}</Text> : null}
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
  quill: { width: 150, height: 120, alignSelf: 'center' },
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
