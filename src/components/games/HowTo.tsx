import { Image, StyleSheet, Text, View } from 'react-native';
import type { MiniGame } from '../../data/miniGames';
import { colors, fonts } from '../../theme/theme';

/** What to do in a game: the aim, and a few pictures with a few words each. */
export function HowTo({ game }: { game: Pick<MiniGame, 'aim' | 'steps'> }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.aim}>{game.aim}</Text>
      {game.steps.map(({ icon, art, text }) => (
        <View key={text} style={styles.step}>
          {art ? <Image source={art} style={styles.art} resizeMode="contain" /> : <Text style={styles.icon}>{icon}</Text>}
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, padding: 12, borderRadius: 18, backgroundColor: 'rgba(242, 193, 78, 0.25)' },
  aim: { fontFamily: fonts.displaySemi, fontSize: 19, lineHeight: 24, textAlign: 'center', color: colors.ink },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 36, fontSize: 25, lineHeight: 32, textAlign: 'center' },
  art: { width: 36, height: 32 },
  text: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 21, color: colors.ink },
});
