import { memo } from 'react';
import { View } from 'react-native';
import { BAKER_ART, BAKER_MS, QUILL_COLS } from '../data/questArt';
import { BAKER } from '../game/town';
import { Cell } from './GuardTower';
import { useAct } from './Quill';

/** The baker beside the bakery: breathes, blinks and lets the basket swing. Only to look at, so taps go through her to the ground. */
export const Baker = memo(function Baker({ worldW, x, y }: { worldW: number; x: number; y: number }) {
  const at = useAct(0, BAKER_MS);
  const w = Math.round((worldW * BAKER.w) / 100 / BAKER_ART.wide);
  const h = Math.round((w * BAKER_ART.h) / BAKER_ART.w);
  return (
    <View
      style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: w, height: h, marginLeft: -w / 2, marginTop: -Math.round(h * BAKER_ART.feet), pointerEvents: 'none' }}
      accessible
      accessibilityLabel="The baker"
    >
      <Cell source={BAKER_ART.source} col={at.col} row={at.row} cols={QUILL_COLS} rows={BAKER_ART.rows} x={0} y={0} w={w} h={h} />
    </View>
  );
});
