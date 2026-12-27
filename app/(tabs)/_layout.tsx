import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, Tabs } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { GameSounds } from '../../src/components/GameSounds';
import { LevelComplete } from '../../src/components/LevelComplete';
import { StoneSceneCover } from '../../src/components/StoneScene';
import { LevelUpBanner } from '../../src/components/LevelUpBanner';
import { QuestGame } from '../../src/components/games/QuestGame';
import { useKidsStore } from '../../src/store/kidsStore';
import { colors, fonts } from '../../src/theme/theme';

const ICONS = {
  home: require('../../assets/game/tabs/home.png'),
  build: require('../../assets/game/tabs/build.png'),
  friends: require('../../assets/game/tabs/friends.png'),
  quests: require('../../assets/game/tabs/quests.png'),
} as Record<string, ImageSourcePropType>;

/** The open tab's icon sits in a gold medallion that stands up out of the wooden bar. */
function TabMark({ tab, focused }: { tab: string; focused: boolean }) {
  return (
    <View style={[styles.mark, focused && styles.markOn]}>
      <Image source={ICONS[tab]} style={focused ? styles.iconOn : styles.icon} resizeMode="contain" />
    </View>
  );
}

function WoodBar() {
  return (
    <LinearGradient colors={['#8A5A33', '#6B4428', '#4E2F1A']} style={StyleSheet.absoluteFill}>
      <View style={styles.trim} />
    </LinearGradient>
  );
}

export default function TabsLayout() {
  const started = useKidsStore((s) => s.started);
  const loaded = useSyncExternalStore(useKidsStore.persist.onFinishHydration, useKidsStore.persist.hasHydrated, () => false);

  // A bookmark or an open page can land here with no game started. No story card opens then, so the field would stay frozen.
  if (loaded && !started) return <Redirect href="/" />;

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: styles.bar,
          tabBarBackground: WoodBar,
          tabBarActiveTintColor: '#FFE08A',
          tabBarInactiveTintColor: colors.cream,
          tabBarIconStyle: styles.iconBox,
          tabBarLabelStyle: styles.label,
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused }) => <TabMark tab="home" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="build"
          options={{
            title: 'Build',
            tabBarIcon: ({ focused }) => <TabMark tab="build" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="friends"
          options={{
            title: 'Friends',
            tabBarIcon: ({ focused }) => <TabMark tab="friends" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="quests"
          options={{
            title: 'Quests',
            tabBarIcon: ({ focused }) => <TabMark tab="quests" focused={focused} />,
          }}
        />
      </Tabs>
      <GameSounds />
      <QuestGame />
      <StoneSceneCover />
      <LevelComplete />
      <LevelUpBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { backgroundColor: '#4E2F1A', borderTopWidth: 0, height: 78, paddingBottom: 8, paddingTop: 6 },
  trim: { height: 4, backgroundColor: colors.goldDeep, borderBottomWidth: 1, borderBottomColor: '#3A2618' },
  // Without flexShrink: 0 the web tab bar squeezes the label and clips the tail of the Q.
  label: { fontFamily: fonts.displaySemi, fontSize: 13, flexShrink: 0 },
  iconBox: { width: 56, height: 42 },
  mark: { width: 56, height: 42, alignItems: 'center', justifyContent: 'center' },
  markOn: {
    height: 56,
    marginTop: -16,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: colors.goldDeep,
    backgroundColor: '#FBE3A4',
  },
  icon: { width: 38, height: 38 },
  iconOn: { width: 42, height: 42 },
});
