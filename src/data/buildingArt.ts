import type { ImageSourcePropType } from 'react-native';
import { buildingPhase } from '../game/world';
import { BUILDINGS } from './catalog';
import type { BuildingId } from './types';

/** Drawn by scripts/build-art.py: early, middle and finished look. */
const STAGES: Partial<Record<BuildingId, ImageSourcePropType[]>> = {
  castle: [
    require('../../assets/game/hut.png'),
    require('../../assets/game/hut-2.png'),
    require('../../assets/game/hut-3.png'),
  ],
  farm: [
    require('../../assets/game/farm.png'),
    require('../../assets/game/farm-2.png'),
    require('../../assets/game/farm-3.png'),
  ],
  hut: [
    require('../../assets/game/shed.png'),
    require('../../assets/game/shed-2.png'),
    require('../../assets/game/shed-3.png'),
  ],
  workshop: [
    require('../../assets/game/workshop.png'),
    require('../../assets/game/workshop-2.png'),
    require('../../assets/game/workshop-3.png'),
  ],
  mill: [
    require('../../assets/game/mill.png'),
    require('../../assets/game/mill-2.png'),
    require('../../assets/game/mill-3.png'),
  ],
};

const TOWERS: ImageSourcePropType[] = [
  require('../../assets/game/tower-site.png'),
  require('../../assets/game/tower.png'),
  require('../../assets/game/tower-stone.png'),
  require('../../assets/game/tower-brick.png'),
  require('../../assets/game/tower-cement.png'),
];

const SITE = require('../../assets/game/site.png') as ImageSourcePropType;
export const STORE_ART = require('../../assets/game/store.png') as ImageSourcePropType;

/** What stands on a plot at this level. Level 0 is the empty plot. */
export function siteArt(site: string, level: number): ImageSourcePropType {
  if (site.startsWith('tower-')) return TOWERS[Math.max(0, Math.min(TOWERS.length - 1, level))];
  const stages = STAGES[site as BuildingId];
  if (!stages || level < 1) return SITE;
  const max = BUILDINGS.find((b) => b.id === site)?.maxLevel ?? 1;
  return stages[buildingPhase(level, max) - 1];
}
