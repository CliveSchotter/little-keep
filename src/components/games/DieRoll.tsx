import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Luck } from '../../game/luck';
import { colors, fonts } from '../../theme/theme';
import { BigButton } from '../BigButton';
import { RollingDie } from './Dice';

/** Quill's clips start with this much lute and a little more, see LEAD_DIE in scripts/build-quill-voice.py. */
const ROLL_MS = 1100;
const TITLE: Record<Luck, string> = { twist: 'A twist!', help: 'A good roll!', great: 'A great roll!' };

type Props = { roll: number; says: string; luck: Luck; /** On the button. */ next: string; onStart: () => void };

/** Old Quill's die tumbles, stops on the roll, and says what that does. */
export function DieRoll({ roll, says, luck, next, onStart }: Props) {
  const [done, setDone] = useState(false);

  return (
    <View style={styles.wrap}>
      <View style={styles.table} accessible accessibilityLabel={done ? `You rolled ${roll}` : 'The die is rolling'}>
        <RollingDie value={roll} sides={20} size={122} ms={ROLL_MS} from={-130} onLand={() => setDone(true)} />
      </View>
      <Text style={styles.title}>{done ? TITLE[luck] : 'The die rolls...'}</Text>
      <Text style={styles.says}>{done ? says : ' '}</Text>
      <BigButton label={next} tone="green" disabled={!done} onPress={onStart} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  table: { height: 170, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  title: { fontFamily: fonts.display, fontSize: 28, textAlign: 'center', color: colors.ink },
  says: { minHeight: 46, fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center', color: colors.ink },
});
