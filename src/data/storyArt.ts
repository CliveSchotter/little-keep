import type { ImageSourcePropType } from 'react-native';
import { siteArt } from './buildingArt';
import type { SpotDef, StoryPic } from './campaign';
import { HERO_ART } from './heroArt';

/** Drawn by scripts/build-art.py. */
const PATCH = require('../../assets/game/story/patch.webp') as ImageSourcePropType;
const PATCH_FENCED = require('../../assets/game/story/patch-fenced.webp') as ImageSourcePropType;
/** Made by scripts/build-dragon-stone.py. */
const STONE = require('../../assets/game/story/dragon-stone.webp') as ImageSourcePropType;
const LANTERN = require('../../assets/game/story/dragon-lantern.webp') as ImageSourcePropType;
export const SCALE_ART = require('../../assets/game/story/scale.webp') as ImageSourcePropType;
const KITTEN_SCALE = require('../../assets/game/story/kitten-scale.webp') as ImageSourcePropType;
const BUMBLE = require('../../assets/game/story/bumble.webp') as ImageSourcePropType;
const BUMBLE_AWAKE = require('../../assets/game/story/bumble-awake.webp') as ImageSourcePropType;
export const KITTEN_ART = require('../../assets/game/story/kitten.webp') as ImageSourcePropType;
export const DRUM_ART = require('../../assets/game/story/drum.webp') as ImageSourcePropType;

/** A place before and after its goal is met. */
export const SPOT_ART: Record<SpotDef['id'], [ImageSourcePropType, ImageSourcePropType]> = {
  patch: [PATCH, PATCH_FENCED],
  kitten: [KITTEN_SCALE, SCALE_ART],
  'far-tower': [siteArt('tower-0', 0), siteArt('tower-0', 1)],
  bumble: [BUMBLE, BUMBLE_AWAKE],
};

/** The picture on a map's opening card, and the one on the card that ends it. */
export const STORY_ART: Record<StoryPic, [ImageSourcePropType, ImageSourcePropType]> = {
  hut: [siteArt('castle', 1), siteArt('castle', 1)],
  mira: [HERO_ART.mira, HERO_ART.mira],
  patch: [PATCH, PATCH_FENCED],
  stone: [siteArt('castle', 3), STONE],
  lantern: [siteArt('workshop', 1), LANTERN],
  kitten: [KITTEN_ART, KITTEN_SCALE],
  blink: [HERO_ART.blink, HERO_ART.blink],
  tower: [siteArt('tower-0', 1), siteArt('tower-0', 1)],
  drum: [DRUM_ART, DRUM_ART],
  bumble: [BUMBLE, BUMBLE_AWAKE],
};
