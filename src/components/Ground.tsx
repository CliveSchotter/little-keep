import { memo } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { MAP, cellKey, tileOrigin } from '../game/world';

/** Drawn by scripts/build-ground.py as one picture cut in nine, by row then column. */
const TILES: ImageSourcePropType[][] = [
  [
    require('../../assets/game/ground/0-0.webp'),
    require('../../assets/game/ground/1-0.webp'),
    require('../../assets/game/ground/2-0.webp'),
  ],
  [
    require('../../assets/game/ground/0-1.webp'),
    require('../../assets/game/ground/1-1.webp'),
    require('../../assets/game/ground/2-1.webp'),
  ],
  [
    require('../../assets/game/ground/0-2.webp'),
    require('../../assets/game/ground/1-2.webp'),
    require('../../assets/game/ground/2-2.webp'),
  ],
];
const FOG = require('../../assets/game/ground/fog.png') as ImageSourcePropType;
/** The fog picture is this much wider than a tile, so it can fade out over its neighbours. */
const FOG_SPREAD = 4 / 3;

/** Meadow, paths and forest floor, with fog over land not walked yet. */
export const Ground = memo(function Ground({ worldW, revealed }: { worldW: number; revealed: Set<string> }) {
  if (worldW <= 0) return null;
  const tile = worldW / MAP;
  const fog = tile * FOG_SPREAD;
  const cells = TILES.flatMap((row, r) => row.map((art, c) => ({ art, c, r, at: tileOrigin(c, r) })));
  return (
    <View style={{ position: 'absolute', width: worldW, height: worldW }}>
      {cells.map(({ art, c, r, at }) => (
        <Image
          key={cellKey(c, r)}
          source={art}
          // A pixel of overlap hides the seam that rounding leaves between tiles.
          style={{ position: 'absolute', left: `${at.x}%`, top: `${at.y}%`, width: tile + 1, height: tile + 1 }}
          resizeMode="stretch"
        />
      ))}
      {cells
        .filter(({ c, r }) => !revealed.has(cellKey(c, r)))
        .map(({ c, r, at }) => (
          <Image
            key={`fog-${cellKey(c, r)}`}
            source={FOG}
            style={{
              position: 'absolute',
              left: `${at.x}%`,
              top: `${at.y}%`,
              width: fog,
              height: fog,
              marginLeft: (tile - fog) / 2,
              marginTop: (tile - fog) / 2,
            }}
            resizeMode="stretch"
          />
        ))}
    </View>
  );
});
