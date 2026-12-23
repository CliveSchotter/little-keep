import { Image, StyleSheet, Text, View } from 'react-native';
import { siteArt } from '../data/buildingArt';
import { findText, outpostIndex, type BuildPlan } from '../game/build';
import { FORT_NAMES } from '../game/world';
import { colors, fonts } from '../theme/theme';
import { CostRow } from './CostRow';

function levelName(plan: BuildPlan, level: number) {
  if (level === 0) return 'Empty plot';
  if (plan.site.startsWith('tower-')) return `Level ${level} · ${FORT_NAMES[level]}`;
  return `Level ${level}`;
}

/** What it looks like now, what it turns into, what that gives you, and what it costs. */
export function BuildPanel({ plan, wall }: { plan: BuildPlan; /** The camp wall's rank. Mine towers look like it. */ wall: number }) {
  const maxed = plan.status === 'maxed';
  const post = plan.level > 0 && outpostIndex(plan.site) >= 0;
  const now = siteArt(plan.site, post ? Math.max(1, wall) : plan.level);
  const then = siteArt(plan.site, plan.level + 1);
  // Some levels keep the same look, so one picture says it better than two alike.
  const sameLook = !maxed && now === then;
  return (
    <View style={styles.panel}>
      <View style={styles.pictures}>
        <View style={styles.side}>
          <View style={styles.frame}>
            <Image source={now} style={styles.art} resizeMode="contain" />
          </View>
          <Text style={styles.level}>{sameLook ? `Level ${plan.level} ➜ Level ${plan.level + 1}` : post ? FORT_NAMES[Math.max(1, wall)] : levelName(plan, plan.level)}</Text>
        </View>
        {maxed || sameLook ? null : (
          <>
            <Text style={styles.arrow}>➜</Text>
            <View style={styles.side}>
              <View style={[styles.frame, styles.frameNext]}>
                <Image source={then} style={styles.art} resizeMode="contain" />
              </View>
              <Text style={styles.level}>{levelName(plan, plan.level + 1)}</Text>
            </View>
          </>
        )}
      </View>
      <Text style={styles.gain}>{post ? 'It changes along with the camp wall.' : maxed ? 'This is as big as it gets.' : plan.gain}</Text>
      {plan.status === 'locked' ? <Text style={styles.reason}>{`🔒 ${plan.reason}`}</Text> : null}
      {plan.status === 'ready' || plan.status === 'short' ? <CostRow cost={plan.cost} /> : null}
      {plan.status === 'short' ? <Text style={styles.find}>{findText(plan)}</Text> : null}
      {plan.status === 'ready' || plan.status === 'short' ? (
        <Text style={styles.how}>
          {plan.level === 0 ? 'Stand on its square in the camp to fill it.' : 'Stand on the square beside it to fill it.'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  pictures: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  side: { alignItems: 'center', gap: 4 },
  frame: {
    width: 104,
    height: 96,
    borderRadius: 18,
    backgroundColor: 'rgba(111, 191, 115, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameNext: { borderWidth: 3, borderColor: colors.gold },
  art: { width: 92, height: 86 },
  level: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.inkSoft },
  arrow: { fontSize: 26, color: colors.goldDeep, marginBottom: 18 },
  gain: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 21, color: colors.ink, textAlign: 'center' },
  reason: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.ink, textAlign: 'center' },
  how: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.meadowDeep, textAlign: 'center' },
  find: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft, textAlign: 'center' },
});
