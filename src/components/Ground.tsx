import { memo } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import type { MapDef, Point } from '../data/campaign';
import type { Ring } from '../game/town';
import { MAP, cellKey, tileOrigin } from '../game/world';

/** Drawn by scripts/build-ground.py from lands.json: one picture for each map, cut in nine, by row then column. */
const TILES: Record<number, ImageSourcePropType[][]> = {
  1: [
    [require('../../assets/game/ground/0-0.webp'), require('../../assets/game/ground/1-0.webp'), require('../../assets/game/ground/2-0.webp')],
    [require('../../assets/game/ground/0-1.webp'), require('../../assets/game/ground/1-1.webp'), require('../../assets/game/ground/2-1.webp')],
    [require('../../assets/game/ground/0-2.webp'), require('../../assets/game/ground/1-2.webp'), require('../../assets/game/ground/2-2.webp')],
  ],
  2: [
    [require('../../assets/game/ground/2/0-0.webp'), require('../../assets/game/ground/2/1-0.webp'), require('../../assets/game/ground/2/2-0.webp')],
    [require('../../assets/game/ground/2/0-1.webp'), require('../../assets/game/ground/2/1-1.webp'), require('../../assets/game/ground/2/2-1.webp')],
    [require('../../assets/game/ground/2/0-2.webp'), require('../../assets/game/ground/2/1-2.webp'), require('../../assets/game/ground/2/2-2.webp')],
  ],
  3: [
    [require('../../assets/game/ground/3/0-0.webp'), require('../../assets/game/ground/3/1-0.webp'), require('../../assets/game/ground/3/2-0.webp')],
    [require('../../assets/game/ground/3/0-1.webp'), require('../../assets/game/ground/3/1-1.webp'), require('../../assets/game/ground/3/2-1.webp')],
    [require('../../assets/game/ground/3/0-2.webp'), require('../../assets/game/ground/3/1-2.webp'), require('../../assets/game/ground/3/2-2.webp')],
  ],
  4: [
    [require('../../assets/game/ground/4/0-0.webp'), require('../../assets/game/ground/4/1-0.webp'), require('../../assets/game/ground/4/2-0.webp')],
    [require('../../assets/game/ground/4/0-1.webp'), require('../../assets/game/ground/4/1-1.webp'), require('../../assets/game/ground/4/2-1.webp')],
    [require('../../assets/game/ground/4/0-2.webp'), require('../../assets/game/ground/4/1-2.webp'), require('../../assets/game/ground/4/2-2.webp')],
  ],
  5: [
    [require('../../assets/game/ground/5/0-0.webp'), require('../../assets/game/ground/5/1-0.webp'), require('../../assets/game/ground/5/2-0.webp')],
    [require('../../assets/game/ground/5/0-1.webp'), require('../../assets/game/ground/5/1-1.webp'), require('../../assets/game/ground/5/2-1.webp')],
    [require('../../assets/game/ground/5/0-2.webp'), require('../../assets/game/ground/5/1-2.webp'), require('../../assets/game/ground/5/2-2.webp')],
  ],
  6: [
    [require('../../assets/game/ground/6/0-0.webp'), require('../../assets/game/ground/6/1-0.webp'), require('../../assets/game/ground/6/2-0.webp')],
    [require('../../assets/game/ground/6/0-1.webp'), require('../../assets/game/ground/6/1-1.webp'), require('../../assets/game/ground/6/2-1.webp')],
    [require('../../assets/game/ground/6/0-2.webp'), require('../../assets/game/ground/6/1-2.webp'), require('../../assets/game/ground/6/2-2.webp')],
  ],
  7: [
    [require('../../assets/game/ground/7/0-0.webp'), require('../../assets/game/ground/7/1-0.webp'), require('../../assets/game/ground/7/2-0.webp')],
    [require('../../assets/game/ground/7/0-1.webp'), require('../../assets/game/ground/7/1-1.webp'), require('../../assets/game/ground/7/2-1.webp')],
    [require('../../assets/game/ground/7/0-2.webp'), require('../../assets/game/ground/7/1-2.webp'), require('../../assets/game/ground/7/2-2.webp')],
  ],
  8: [
    [require('../../assets/game/ground/8/0-0.webp'), require('../../assets/game/ground/8/1-0.webp'), require('../../assets/game/ground/8/2-0.webp')],
    [require('../../assets/game/ground/8/0-1.webp'), require('../../assets/game/ground/8/1-1.webp'), require('../../assets/game/ground/8/2-1.webp')],
    [require('../../assets/game/ground/8/0-2.webp'), require('../../assets/game/ground/8/1-2.webp'), require('../../assets/game/ground/8/2-2.webp')],
  ],
  9: [
    [require('../../assets/game/ground/9/0-0.webp'), require('../../assets/game/ground/9/1-0.webp'), require('../../assets/game/ground/9/2-0.webp')],
    [require('../../assets/game/ground/9/0-1.webp'), require('../../assets/game/ground/9/1-1.webp'), require('../../assets/game/ground/9/2-1.webp')],
    [require('../../assets/game/ground/9/0-2.webp'), require('../../assets/game/ground/9/1-2.webp'), require('../../assets/game/ground/9/2-2.webp')],
  ],
  10: [
    [require('../../assets/game/ground/10/0-0.webp'), require('../../assets/game/ground/10/1-0.webp'), require('../../assets/game/ground/10/2-0.webp')],
    [require('../../assets/game/ground/10/0-1.webp'), require('../../assets/game/ground/10/1-1.webp'), require('../../assets/game/ground/10/2-1.webp')],
    [require('../../assets/game/ground/10/0-2.webp'), require('../../assets/game/ground/10/1-2.webp'), require('../../assets/game/ground/10/2-2.webp')],
  ],
};
const FOG = require('../../assets/game/ground/fog.png') as ImageSourcePropType;
/** The fog picture is this much wider than a tile, so it can fade out over its neighbours. */
const FOG_SPREAD = 4 / 3;

const DIRT = require('../../assets/game/story/dirt.webp') as ImageSourcePropType;
/** The clearing of a mine yard, drawn by scripts/build-ground.py with `--yard`. It reaches this far past the walls, in % of the world. */
const YARDS: Record<number, ImageSourcePropType> = {
  1: require('../../assets/game/ground/yard/1.webp'),
  2: require('../../assets/game/ground/yard/2.webp'),
  3: require('../../assets/game/ground/yard/3.webp'),
  4: require('../../assets/game/ground/yard/4.webp'),
  5: require('../../assets/game/ground/yard/5.webp'),
  6: require('../../assets/game/ground/yard/6.webp'),
  7: require('../../assets/game/ground/yard/7.webp'),
  8: require('../../assets/game/ground/yard/8.webp'),
  9: require('../../assets/game/ground/yard/9.webp'),
  10: require('../../assets/game/ground/yard/10.webp'),
};
const YARD_EDGE = 4;

/** Meadow, paths and forest floor, with fog over land not walked yet. */
export const Ground = memo(function Ground({ worldW, revealed, n, map, yards }: { worldW: number; n: number; revealed: Set<string>; map: MapDef; yards: Ring[] }) {
  if (worldW <= 0) return null;
  const tile = worldW / MAP;
  const fog = tile * FOG_SPREAD;
  const cells = TILES[n].flatMap((row, r) => row.map((art, c) => ({ art, c, r, at: tileOrigin(c, r) })));
  const dirt = (key: string, p: Point, w: number) => (
    <Image
      key={key}
      source={DIRT}
      style={{
        position: 'absolute',
        left: `${p.x - w / 2}%`,
        top: `${p.y - w * 0.36}%`,
        width: (w / 100) * worldW,
        height: (w / 100) * worldW * 0.72,
      }}
      resizeMode="stretch"
    />
  );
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
      {yards.map(({ l, r, t, b }) => (
        <Image
          key={`yard-${l}`}
          source={YARDS[n]}
          style={{
            position: 'absolute',
            left: `${l - YARD_EDGE}%`,
            top: `${t - YARD_EDGE}%`,
            width: ((r - l + 2 * YARD_EDGE) / 100) * worldW,
            height: ((b - t + 2 * YARD_EDGE) / 100) * worldW,
          }}
          resizeMode="stretch"
        />
      ))}
      {map.spot ? dirt('spot', { x: map.spot.x, y: map.spot.y + 1.5 }, map.spot.w * 1.7) : null}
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
