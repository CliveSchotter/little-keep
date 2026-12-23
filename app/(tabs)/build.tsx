import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bubble } from '../../src/components/Bubble';
import { BuildPanel } from '../../src/components/BuildPanel';
import { Shell } from '../../src/components/Shell';
import { Toast } from '../../src/components/Toast';
import { TopBar } from '../../src/components/TopBar';
import { BUILDINGS } from '../../src/data/catalog';
import { CAMP_SITES, OUTPOST_SITES, TOWER_SITES, buildPlan, outpostIndex, towerIndex } from '../../src/game/build';
import { useKidsStore } from '../../src/store/kidsStore';
import { colors, fonts } from '../../src/theme/theme';

export default function BuildScreen() {
  const insets = useSafeAreaInsets();
  const state = useKidsStore();

  const towers = TOWER_SITES.map((site) => buildPlan(state, site));
  const built = towers.filter((t) => t.level > 0).length;
  // One card for all four corners: it always offers the one furthest behind, and of those one that stands.
  const tower = [...towers].sort((a, b) => a.level - b.level || Number(a.status === 'locked') - Number(b.status === 'locked'))[0];
  // One card for both towers at the gold mine, once it is found.
  const posts = OUTPOST_SITES.map((site) => buildPlan(state, site)).filter((p) => p.status !== 'locked');
  const post = posts.find((p) => p.level === 0) ?? posts[0];
  const [castle, ...rest] = CAMP_SITES.map((site) => buildPlan(state, site));

  return (
    <Shell>
      <View style={{ paddingTop: insets.top + 8 }}>
        <TopBar />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Build</Text>
        <Text style={styles.sub}>
          Chop pines for wood and shoo trolls for coins. Then stand on a square in your camp and it fills up.
        </Text>
        {[castle, tower, ...(post ? [post] : []), ...rest].map((plan) => {
          const corner = towerIndex(plan.site) >= 0;
          const def = BUILDINGS.find((b) => b.id === (corner ? 'lookout' : plan.site));
          return (
            <Bubble key={corner ? 'tower' : plan.site}>
              <Text style={styles.name}>{corner ? `${plan.name}s · ${built} of 4 built` : plan.name}</Text>
              <Text style={styles.blurb}>
                {outpostIndex(plan.site) >= 0 ? 'Two towers can stand beside the gold mine. They keep trolls away and help you dig up more coins.' : def?.blurb}
              </Text>
              <BuildPanel plan={plan} wall={state.fortLevel ?? 0} />
            </Bubble>
          );
        })}
      </ScrollView>
      <Toast message={state.lastMessage} />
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
  name: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink },
  blurb: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.inkSoft, marginTop: 2, marginBottom: 12 },
});
