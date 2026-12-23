import { memo } from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { wallArt } from '../data/wallArt';
import { GATE, wallPieces, wallRuns, type WallLook, type Walls } from '../game/walls';

type Props = { walls: Walls; edge: number; rank: number; look: WallLook; worldW: number; worldH: number };

/** One picture of the wall. A stretch much shorter than the picture shows a part of it, or the stones would look squeezed. */
function Piece({ art, x, y, w, h, wide, high }: { art: ImageSourcePropType; x: number; y: number; w: number; h: number; wide: number; high: number }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', zIndex: 3 }}>
      <Image source={art} style={{ width: w < wide * 0.7 ? wide : w, height: h < high * 0.7 ? high : h }} resizeMode="stretch" />
    </View>
  );
}

/** One side of the camp's wall. The pictures for each rank come from `wallArt`. */
export const WallSide = memo(function WallSide({ walls, edge, rank, look, worldW, worldH }: Props) {
  const { flat, tall, gate } = wallArt(rank);
  const runs = wallRuns(walls, edge);
  return (
    <>
      {runs.flatMap((run, k) => {
        const x = Math.round((run.x / 100) * worldW);
        const y = Math.round((run.y / 100) * worldH);
        const length = Math.round((run.length / 100) * (run.flat ? worldW : worldH));
        return wallPieces(length, run.flat ? flat.w : tall.h).map(([at, size]) =>
          run.flat ? (
            <Piece key={`${k}-${at}`} art={flat[look]} x={x + at} y={y - flat.line} w={size} h={flat.h} wide={flat.w} high={flat.h} />
          ) : (
            <Piece key={`${k}-${at}`} art={tall[look]} x={x - tall.w / 2} y={y + at} w={tall.w} h={size} wide={tall.w} high={tall.h} />
          )
        );
      })}
      {/* The gate posts stay up when the south side breaks, so the way in still shows. */}
      {edge === 3
        ? GATE.map((at) => (
            <Image
              key={`gate-${at}`}
              source={gate.art}
              style={{
                position: 'absolute',
                left: Math.round((at / 100) * worldW - gate.w / 2),
                top: Math.round((walls.ring.b / 100) * worldH - gate.line),
                width: gate.w,
                height: gate.h,
                zIndex: 4,
              }}
              resizeMode="stretch"
            />
          ))
        : null}
    </>
  );
});
