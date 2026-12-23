import { memo } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { wallArt } from '../data/wallArt';
import { gateways, wallPieces, wallRuns, type WallLook, type Walls } from '../game/walls';

type Props = { walls: Walls; side: number; rank: number; look: WallLook; /** The runes flash. */ flash: boolean; worldW: number; worldH: number };

/** One picture of the wall. A stretch much shorter than the picture shows a part of it, or the stones would look squeezed. */
function Piece({ art, x, y, w, h, wide, high }: { art: ImageSourcePropType; x: number; y: number; w: number; h: number; wide: number; high: number }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', zIndex: 3 }}>
      <Image source={art} style={{ width: w < wide * 0.7 ? wide : w, height: h < high * 0.7 ? high : h }} resizeMode="stretch" />
    </View>
  );
}

/** The door to a mine yard is small, and a square to build on lies just north of it. */
export const DOOR_POST = 0.6;

/** One side of the camp's wall. The pictures for each rank come from `wallArt`. */
export const WallSide = memo(function WallSide({ walls, side, rank, look, flash, worldW, worldH }: Props) {
  const art = wallArt(rank);
  const { flat, tall, gate } = art.boxes;
  const px = (pct: number) => Math.round((pct / 100) * worldW);
  const py = (pct: number) => Math.round((pct / 100) * worldH);
  // Posts stand beside the way through, never in it. The gate's east post is also the first post of the door next to it.
  const [[west, east]] = gateways(walls);
  const posts =
    side === 3
      ? [
          { x: px(west) - gate.w, size: 1 },
          { x: px(east), size: 1 },
          ...walls.yards.map((yard) => ({ x: px(yard.door[1]), size: DOOR_POST })),
        ]
      : [];
  const runs = wallRuns(walls, side);
  return (
    <>
      {runs.flatMap((run, k) => {
        const x = px(run.x);
        const y = py(run.y);
        const length = run.flat ? px(run.length) : py(run.length);
        return wallPieces(length, run.flat ? flat.w : tall.h).map(([at, size]) =>
          run.flat ? (
            <Piece key={`${k}-${at}`} art={art.flat[look]} x={x + at} y={y - flat.line} w={size} h={flat.h} wide={flat.w} high={flat.h} />
          ) : (
            <Piece key={`${k}-${at}`} art={art.tall[look]} x={x - tall.w / 2} y={y + at} w={tall.w} h={size} wide={tall.w} high={tall.h} />
          )
        );
      })}
      {flash
        ? runs.map((run, k) => (
            <View
              key={`flash-${k}`}
              style={{
                position: 'absolute',
                left: px(run.x) - (run.flat ? 0 : 16),
                top: py(run.y) - (run.flat ? 34 : 0),
                width: run.flat ? px(run.length) : 32,
                height: run.flat ? 42 : py(run.length),
                borderRadius: 12,
                borderWidth: 3,
                borderColor: '#D8FBFF',
                backgroundColor: 'rgba(95, 227, 255, 0.55)',
                zIndex: 3,
              }}
            />
          ))
        : null}
      {/* The posts stay up when the south side breaks, so the way in still shows. */}
      {posts.map(({ x, size }, k) => (
        <Image
          key={`post-${k}`}
          source={art.gate}
          style={{
            position: 'absolute',
            left: x,
            top: py(walls.ring.b) - gate.line * size,
            width: gate.w * size,
            height: gate.h * size,
            zIndex: 4,
          }}
          resizeMode="stretch"
        />
      ))}
    </>
  );
});
