import { memo, useEffect, useState } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, View } from 'react-native';
import { type ForestPine } from '../game/forest';
import { landData } from '../game/town';
import { MAP } from '../game/world';
import { colors } from '../theme/theme';

const PINE_W = 72;
const PINE_H = 128;

const art = (source: unknown, w = PINE_W) => ({ source: source as ImageSourcePropType, w });

/** Every kind of tree, with its width where it is not a pine's. All are as tall as the pines. Drawn by scripts/build-trees.py; the coloured pines by scripts/build-seasons.py. */
const TREE_ART: Record<string, { source: ImageSourcePropType; w: number }> = {
  'pine-0': art(require('../../assets/game/pine.png')),
  'pine-1': art(require('../../assets/game/pine-deep.png')),
  'pine-2': art(require('../../assets/game/pine-light.png')),
  'gold-0': art(require('../../assets/game/pines/gold-0.webp')),
  'gold-2': art(require('../../assets/game/pines/gold-2.webp')),
  'autumn-1': art(require('../../assets/game/pines/autumn-1.webp')),
  'frost-0': art(require('../../assets/game/pines/frost-0.webp')),
  'frost-2': art(require('../../assets/game/pines/frost-2.webp')),
  'snow-0': art(require('../../assets/game/pines/snow-0.webp')),
  'snow-1': art(require('../../assets/game/pines/snow-1.webp')),
  'snow-2': art(require('../../assets/game/pines/snow-2.webp')),
  birch: art(require('../../assets/game/trees/birch.webp'), 77),
  oak: art(require('../../assets/game/trees/oak.webp'), 116),
  maple: art(require('../../assets/game/trees/maple.webp'), 100),
  willow: art(require('../../assets/game/trees/willow.webp'), 121),
  fairy: art(require('../../assets/game/trees/fairy.webp'), 103),
  bare: art(require('../../assets/game/trees/bare.webp'), 84),
};
/** What grows on a map, by `PineLook`. */
const treeArt = (map: number, pine: ForestPine) => TREE_ART[landData(map).trees[pine.look]] ?? TREE_ART['pine-0'];
const STUMP_ART = require('../../assets/game/pine-stump.png') as ImageSourcePropType;

/** Shows for a moment while the ground loads. */
export const FOREST_FLOOR = '#35774A';

/** World width the pine art was sized for. Pines follow the map, so the clearings hold on small phones too. */
const PHONE_WORLD = 2010;

export function pineScale(worldW: number) {
  return Math.max(0.6, Math.min(1.7, worldW / PHONE_WORLD));
}

/** `worldW` is the width the pine is sized for: the world's own, or less of it once the camp has opened up. */
export function pineSize(pine: ForestPine, worldW: number) {
  const k = pineScale(worldW) * pine.scale;
  return { w: PINE_W * k, h: PINE_H * k };
}

/** True when x/y (world %) lands on the pine as drawn, from its top to its roots. */
export function pineTapped(pine: ForestPine, x: number, y: number, worldW: number, worldH: number, sizeW = worldW) {
  const { w, h } = pineSize(pine, sizeW);
  const dx = Math.abs(((pine.x - x) / 100) * worldW);
  const up = ((pine.y - y) / 100) * worldH;
  return dx <= Math.max(w / 2, 24) && up >= -24 && up <= h;
}

/** True when a pine painted at `pine` would hide something standing at x/y (world %). */
export function pineHides(pine: ForestPine, x: number, y: number, worldW: number, worldH: number, sizeW = worldW) {
  const { w, h } = pineSize(pine, sizeW);
  const dx = Math.abs(((pine.x - x) / 100) * worldW);
  const dy = ((pine.y - y) / 100) * worldH;
  return dx < w / 2 + 18 && dy > -24 && dy < h + 12;
}

type PineProps = {
  pine: ForestPine;
  /** The map it stands on. */
  map: number;
  worldW: number;
  chopped: boolean;
  faded: boolean;
  tilt: number;
  /** The tree the next swing will hit. */
  aimed: boolean;
};

/** Memoised: the field re-renders many times a second, a pine almost never changes. */
export const Pine = memo(function Pine({ pine, map, worldW, chopped, faded, tilt, aimed }: PineProps) {
  const { w, h } = pineSize(pine, worldW);
  const tree = treeArt(map, pine);
  const treeW = (w * tree.w) / PINE_W;
  if (chopped) {
    const s = pine.main ? 40 : 28;
    return (
      <Image
        source={STUMP_ART}
        style={{
          position: 'absolute',
          left: `${pine.x}%`,
          top: `${pine.y}%`,
          width: s,
          height: s * 0.9,
          marginLeft: -s / 2,
          marginTop: -s * 0.45,
        }}
        resizeMode="contain"
      />
    );
  }
  return (
    <View
      style={{
        position: 'absolute',
        left: `${pine.x}%`,
        top: `${pine.y}%`,
        width: w,
        height: h,
        marginLeft: -w / 2,
        marginTop: -h + 12,
        opacity: faded ? 0.3 : 1,
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: w * 0.16,
          bottom: -h * 0.03,
          width: w * 0.68,
          height: h * 0.12,
          borderRadius: '50%',
          backgroundColor: 'rgba(14, 44, 26, 0.38)',
        }}
      />
      {aimed ? (
        <View
          style={{
            position: 'absolute',
            left: -w * 0.04,
            bottom: -h * 0.07,
            width: w * 1.08,
            height: h * 0.2,
            borderRadius: '50%',
            borderWidth: 4,
            borderColor: colors.gold,
            backgroundColor: 'rgba(242, 193, 78, 0.35)',
          }}
        />
      ) : null}
      <Image
        source={tree.source}
        style={{ width: treeW, height: h, marginLeft: (w - treeW) / 2, transform: [{ scaleX: pine.flip ? -1 : 1 }, { rotate: `${tilt}deg` }] }}
        resizeMode="contain"
      />
    </View>
  );
});

export const FALL_MS = 520;

/** The one tree just chopped, tipping over away from the hero. Its stump is already drawn by `Pine`. */
export function FallingPine({ pine, map, worldW, away }: { pine: ForestPine; map: number; worldW: number; away: 1 | -1 }) {
  const { w, h } = pineSize(pine, worldW);
  const tree = treeArt(map, pine);
  const treeW = (w * tree.w) / PINE_W;
  const [fall] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(fall, {
      toValue: 1,
      duration: FALL_MS,
      easing: Easing.in(Easing.quad),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [fall]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: `${pine.x}%`,
        top: `${pine.y}%`,
        width: w,
        height: h,
        marginLeft: -w / 2,
        marginTop: -h + 12,
        opacity: fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
        transformOrigin: '50% 92%',
        transform: [{ rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${84 * away}deg`] }) }],
      }}
    >
      <Image
        source={tree.source}
        style={{ width: treeW, height: h, marginLeft: (w - treeW) / 2, transform: [{ scaleX: pine.flip ? -1 : 1 }] }}
        resizeMode="contain"
      />
    </Animated.View>
  );
}

/** Pines whose art touches the screen, with a margin so none pop in while walking. */
export function pineInView(
  pine: ForestPine,
  cam: { x: number; y: number },
  view: { width: number; height: number },
  world: { w: number; h: number },
  sizeW = world.w
) {
  const px = (pine.x / 100) * world.w + cam.x;
  const py = (pine.y / 100) * world.h + cam.y;
  const pad = world.w / MAP / 12;
  const { w, h } = pineSize(pine, sizeW);
  return px > -w / 2 - pad && px < view.width + w / 2 + pad && py > -pad - 20 && py < view.height + h + pad;
}
