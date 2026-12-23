import type { ImageSourcePropType } from 'react-native';

/** Drawn by scripts/build-tiptoe.py: one row of frames, four of a snore, then one eye open, then wide awake. */
export const SLEEPER_SHEET = require('../../assets/game/tiptoe/troll.webp') as ImageSourcePropType;
export const SLEEPER_COLS = 6;
export const SLEEPER_SNORE = [0, 1, 2, 3];
export const SLEEPER_STIRS = 4;
export const SLEEPER_AWAKE = 5;

export const WOODS_ART = require('../../assets/game/tiptoe/woods.webp') as ImageSourcePropType;
export const STONE_ART = require('../../assets/game/tiptoe/stone.webp') as ImageSourcePropType;
export const BUSH_ART = require('../../assets/game/tiptoe/bush.webp') as ImageSourcePropType;
export const TWIG_ART = require('../../assets/game/tiptoe/twig.webp') as ImageSourcePropType;
