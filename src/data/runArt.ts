import type { ImageSourcePropType } from 'react-native';

type Art = {
  source: ImageSourcePropType;
  /** Height of one frame against its width. */
  tall: number;
  /** Width in lanes. */
  lanes: number;
  /** How much of the picture lies in front of the spot it stands on, as a share of its height. */
  foot: number;
  frames?: number;
};

const art = (source: number, tall: number, lanes: number, foot = 0.1, frames = 1): Art => ({ source: source as ImageSourcePropType, tall, lanes, foot, frames });

/** Drawn by scripts/build-run-art.py for Firewood Run. */
export const RUN_ART = {
  sled0: art(require('../../assets/game/run/sled-0.webp'), 1.179, 0.72, 0.1),
  sled1: art(require('../../assets/game/run/sled-1.webp'), 1.179, 0.72, 0.1),
  sled2: art(require('../../assets/game/run/sled-2.webp'), 1.179, 0.72, 0.1),
  sled3: art(require('../../assets/game/run/sled-3.webp'), 1.179, 0.72, 0.1),
  pip: art(require('../../assets/game/run/pip.webp'), 1.075, 1.05, 0.0, 6),
  chaser: art(require('../../assets/game/run/chaser.webp'), 1.032, 1.15, 0.06, 8),
  rock: art(require('../../assets/game/run/rock.webp'), 0.661, 0.95, 0.16),
  ice: art(require('../../assets/game/run/ice.webp'), 0.341, 1.0, 0.45),
  trunk: art(require('../../assets/game/run/trunk.webp'), 0.479, 0.98, 0.2),
  bar: art(require('../../assets/game/run/bar.webp'), 0.132, 3.3, 0.25),
  pickup: art(require('../../assets/game/run/pickup.webp'), 1.240, 0.6, 0.12),
  gold: art(require('../../assets/game/run/gold.webp'), 1.295, 0.62, 0.12),
  lantern: art(require('../../assets/game/run/lantern.webp'), 1.906, 0.75, 0.08),
  gate: art(require('../../assets/game/run/gate.webp'), 0.543, 4.6, 0.06),
  cabin: art(require('../../assets/game/run/cabin.webp'), 1.224, 2.4, 0.06),
  bonfire: art(require('../../assets/game/run/bonfire.webp'), 0.929, 1.3, 0.15),
  pine0: art(require('../../assets/game/pines/snow-0.webp'), 1.861, 1.15, 0.03),
  pine1: art(require('../../assets/game/pines/snow-1.webp'), 1.861, 1.15, 0.03),
  pine2: art(require('../../assets/game/pines/snow-2.webp'), 1.861, 1.15, 0.03),
} satisfies Record<string, Art>;

/** With three logs, two, one and none. */
export const SLED_ART = [RUN_ART.sled0, RUN_ART.sled1, RUN_ART.sled2, RUN_ART.sled3];
export const ROAD_ART = require('../../assets/game/run/road.webp') as ImageSourcePropType;
export const SKY_ART = require('../../assets/game/run/sky.webp') as ImageSourcePropType;
export const GLOW_ART = require('../../assets/game/run/glow.webp') as ImageSourcePropType;
