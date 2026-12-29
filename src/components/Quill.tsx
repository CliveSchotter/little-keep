import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MUSIC_MS, QUILL_CAMP, QUILL_COLS, QUILL_FACE, QUILL_FRAMES, TALE_MS, quillCell } from '../data/questArt';
import type { Land } from '../game/town';
import { colors } from '../theme/theme';
import { Cell } from './GuardTower';

/** Runs through the sixteen frames of an act that starts at `row`, over and over. */
export function useAct(row: number, ms: number) {
  const [cell, setCell] = useState(row * QUILL_COLS);
  useEffect(() => {
    const t0 = Date.now();
    const show = () => setCell(quillCell(row, Date.now() - t0, ms));
    show();
    const timer = setInterval(show, ms / QUILL_FRAMES / 2);
    return () => clearInterval(timer);
  }, [row, ms]);
  return { col: cell % QUILL_COLS, row: Math.floor(cell / QUILL_COLS) };
}

/** The picture has a little air at the sides for the music, so its frame is wider than the ground it covers. */
const AIR = 1.1;

/** Old Quill by the fire under the red flag: plays the lute, and tells a tale while there is a quest to start. */
export const QuillCamp = memo(function QuillCamp({ worldW, flag, telling }: { worldW: number; flag: Land['flag']; telling: boolean }) {
  const at = useAct(telling ? 2 : 0, telling ? TALE_MS : MUSIC_MS);
  const w = Math.round((worldW * flag.w * AIR) / 100);
  const h = Math.round((w * QUILL_CAMP.h) / QUILL_CAMP.w);
  return (
    <View
      style={{ position: 'absolute', left: `${flag.x}%`, top: `${flag.y + flag.h / 2}%`, width: w, height: h, marginLeft: -w / 2, marginTop: -h }}
      accessible
      accessibilityLabel="Old Quill, by the red flag"
    >
      <Cell source={QUILL_CAMP.source} col={at.col} row={at.row} cols={QUILL_COLS} rows={QUILL_CAMP.rows} x={0} y={0} w={w} h={h} />
    </View>
  );
});

/** Old Quill from close by, telling the tale on the card. */
export function QuillFace({ width }: { width: number }) {
  const at = useAct(0, TALE_MS);
  const h = Math.round((width * QUILL_FACE.h) / QUILL_FACE.w);
  return (
    <View style={[styles.frame, { width: width + 6, height: h + 6 }]}>
      <LinearGradient colors={['#2C3E66', '#8A5A6E', '#F0A25A']} style={StyleSheet.absoluteFill} />
      <Cell source={QUILL_FACE.source} col={at.col} row={at.row} cols={QUILL_COLS} rows={QUILL_FACE.rows} x={0} y={0} w={width} h={h} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', borderRadius: 22, borderWidth: 3, borderColor: colors.gold, overflow: 'hidden' },
});
