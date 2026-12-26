import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { findOf, findSays, type Find } from '../game/chopLuck';
import { colors, fonts } from '../theme/theme';
import { RollingDie } from './games/Dice';

export const CHOP_ROLL_MS = 750;
/** How long the die and its words stay after it lies still. */
export const CHOP_SHOW_MS = 1700;

export type ChopRoll = { id: string; x: number; y: number; roll: number; lands: number; paid: boolean };

const TONE: Record<Find, string> = { treasure: colors.gold, creature: '#C8392E', nothing: '#7FA05A' };
const DIE = 54;
const WIDE = 190;

/** Quill's die over the stump of a big pine, and what it found. */
export function ChopDie({ roll, map }: { roll: ChopRoll; map: number }) {
  const [landed, setLanded] = useState(false);
  const says = findSays(roll.roll, map);
  return (
    <View
      style={[styles.wrap, { left: `${roll.x}%`, top: `${roll.y}%` }]}
      accessible
      accessibilityLabel={landed ? `You rolled ${roll.roll}. ${says}` : 'The die is rolling'}
    >
      <RollingDie value={roll.roll} sides={20} size={DIE} ms={CHOP_ROLL_MS} from={-70} onLand={() => setLanded(true)} />
      <View style={[styles.tag, { borderColor: TONE[findOf(roll.roll)] }, !landed && styles.hidden]}>
        <Text style={styles.text}>{says}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', width: WIDE, marginLeft: -WIDE / 2, marginTop: -150, alignItems: 'center', gap: 2, zIndex: 9, pointerEvents: 'none' },
  tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 14, borderWidth: 3, backgroundColor: colors.cream },
  hidden: { opacity: 0 },
  text: { fontFamily: fonts.display, fontSize: 16, lineHeight: 21, color: colors.ink },
});
