import { memo } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import type { MapDef, Point, Season } from '../data/campaign';
import type { Ring } from '../game/town';
import { MAP, cellKey, tileOrigin } from '../game/world';

/** Drawn by scripts/build-ground.py as one picture cut in nine, by row then column. */
const TILES: Record<'summer' | Season, ImageSourcePropType[][]> = {
  summer: [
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
  ],
  gold: [
    [
      require('../../assets/game/ground/gold/0-0.webp'),
      require('../../assets/game/ground/gold/1-0.webp'),
      require('../../assets/game/ground/gold/2-0.webp'),
    ],
    [
      require('../../assets/game/ground/gold/0-1.webp'),
      require('../../assets/game/ground/gold/1-1.webp'),
      require('../../assets/game/ground/gold/2-1.webp'),
    ],
    [
      require('../../assets/game/ground/gold/0-2.webp'),
      require('../../assets/game/ground/gold/1-2.webp'),
      require('../../assets/game/ground/gold/2-2.webp'),
    ],
  ],
  autumn: [
    [
      require('../../assets/game/ground/autumn/0-0.webp'),
      require('../../assets/game/ground/autumn/1-0.webp'),
      require('../../assets/game/ground/autumn/2-0.webp'),
    ],
    [
      require('../../assets/game/ground/autumn/0-1.webp'),
      require('../../assets/game/ground/autumn/1-1.webp'),
      require('../../assets/game/ground/autumn/2-1.webp'),
    ],
    [
      require('../../assets/game/ground/autumn/0-2.webp'),
      require('../../assets/game/ground/autumn/1-2.webp'),
      require('../../assets/game/ground/autumn/2-2.webp'),
    ],
  ],
  frost: [
    [
      require('../../assets/game/ground/frost/0-0.webp'),
      require('../../assets/game/ground/frost/1-0.webp'),
      require('../../assets/game/ground/frost/2-0.webp'),
    ],
    [
      require('../../assets/game/ground/frost/0-1.webp'),
      require('../../assets/game/ground/frost/1-1.webp'),
      require('../../assets/game/ground/frost/2-1.webp'),
    ],
    [
      require('../../assets/game/ground/frost/0-2.webp'),
      require('../../assets/game/ground/frost/1-2.webp'),
      require('../../assets/game/ground/frost/2-2.webp'),
    ],
  ],
  snow: [
    [
      require('../../assets/game/ground/snow/0-0.webp'),
      require('../../assets/game/ground/snow/1-0.webp'),
      require('../../assets/game/ground/snow/2-0.webp'),
    ],
    [
      require('../../assets/game/ground/snow/0-1.webp'),
      require('../../assets/game/ground/snow/1-1.webp'),
      require('../../assets/game/ground/snow/2-1.webp'),
    ],
    [
      require('../../assets/game/ground/snow/0-2.webp'),
      require('../../assets/game/ground/snow/1-2.webp'),
      require('../../assets/game/ground/snow/2-2.webp'),
    ],
  ],
};
const FOG = require('../../assets/game/ground/fog.png') as ImageSourcePropType;
/** The fog picture is this much wider than a tile, so it can fade out over its neighbours. */
const FOG_SPREAD = 4 / 3;

const DIRT = require('../../assets/game/story/dirt.webp') as ImageSourcePropType;
const TRAIL_STEP = 1.3;

/** Points along a trail, close enough together for soft patches of dirt to run into one path. */
function trailSteps(trail: Point[]): Point[] {
  return trail.slice(1).flatMap((b, i) => {
    const a = trail[i];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / TRAIL_STEP));
    return Array.from({ length: n }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }));
  });
}

/** The clearing of a mine yard, drawn by scripts/build-ground.py with `--yard`. It reaches this far past the walls, in % of the world. */
const YARDS: Record<'summer' | Season, ImageSourcePropType> = {
  summer: require('../../assets/game/ground/yard/summer.webp'),
  gold: require('../../assets/game/ground/yard/gold.webp'),
  autumn: require('../../assets/game/ground/yard/autumn.webp'),
  frost: require('../../assets/game/ground/yard/frost.webp'),
  snow: require('../../assets/game/ground/yard/snow.webp'),
};
const YARD_EDGE = 4;

/** Meadow, paths and forest floor, with fog over land not walked yet. */
export const Ground = memo(function Ground({ worldW, revealed, map, yards }: { worldW: number; revealed: Set<string>; map: MapDef; yards: Ring[] }) {
  if (worldW <= 0) return null;
  const tile = worldW / MAP;
  const fog = tile * FOG_SPREAD;
  const cells = TILES[map.season ?? 'summer'].flatMap((row, r) => row.map((art, c) => ({ art, c, r, at: tileOrigin(c, r) })));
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
      <View style={[StyleSheet.absoluteFill, map.flip && { transform: [{ scaleX: -1 }] }]}>
      {cells.map(({ art, c, r, at }) => (
        <Image
          key={cellKey(c, r)}
          source={art}
          // A pixel of overlap hides the seam that rounding leaves between tiles.
          style={{ position: 'absolute', left: `${at.x}%`, top: `${at.y}%`, width: tile + 1, height: tile + 1 }}
          resizeMode="stretch"
        />
      ))}
      </View>
      {yards.map(({ l, r, t, b }) => (
        <Image
          key={`yard-${l}`}
          source={YARDS[map.season ?? 'summer']}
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
      {trailSteps(map.trail).map((p, i) => dirt(`t${i}`, p, 4.6))}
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
