import { Redirect, Tabs } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { LevelComplete } from '../../src/components/LevelComplete';
import { LevelUpBanner } from '../../src/components/LevelUpBanner';
import { useKidsStore } from '../../src/store/kidsStore';
import { colors, fonts } from '../../src/theme/theme';

const TINT = {
  home: colors.skyDeep,
  build: colors.goldDeep,
  friends: colors.meadowDeep,
  quests: colors.coral,
} as const;

function TabMark({ tone, focused }: { tone: keyof typeof TINT; focused: boolean }) {
  return (
    <View
      style={[
        styles.mark,
        {
          backgroundColor: focused ? TINT[tone] : 'rgba(43, 58, 66, 0.18)',
          borderColor: focused ? colors.ink : colors.border,
        },
      ]}
    />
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
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.inkSoft,
          tabBarLabelStyle: styles.label,
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused }) => <TabMark tone="home" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="build"
          options={{
            title: 'Build',
            tabBarIcon: ({ focused }) => <TabMark tone="build" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="friends"
          options={{
            title: 'Friends',
            tabBarIcon: ({ focused }) => <TabMark tone="friends" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="quests"
          options={{
            title: 'Quests',
            tabBarIcon: ({ focused }) => <TabMark tone="quests" focused={focused} />,
          }}
        />
      </Tabs>
      <LevelComplete />
      <LevelUpBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: {
    backgroundColor: colors.cream,
    borderTopColor: colors.border,
    borderTopWidth: 2,
    height: 70,
    paddingBottom: 10,
    paddingTop: 8,
  },
  // Without flexShrink: 0 the web tab bar squeezes the label and clips the tail of the Q.
  label: { fontFamily: fonts.bodyBold, fontSize: 12, flexShrink: 0 },
  mark: {
    width: 22,
    height: 10,
    borderRadius: 6,
    borderWidth: 2,
  },
});
