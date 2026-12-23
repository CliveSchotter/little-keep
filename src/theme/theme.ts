import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  sky: '#7EC8E3',
  skyDeep: '#4FA8C8',
  meadow: '#6FBF73',
  meadowDeep: '#3E9A4A',
  gold: '#F2C14E',
  goldDeep: '#D4A017',
  /** Gold that reads as text on cream. */
  goldInk: '#8A5F00',
  cream: '#FFF8E8',
  ink: '#2B3A42',
  inkSoft: '#5A6B73',
  coral: '#F0785A',
  lilac: '#A98BDB',
  white: '#FFFFFF',
  panel: 'rgba(255, 248, 232, 0.92)',
  border: 'rgba(43, 58, 66, 0.12)',
} as const;

export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  displayMed: 'Fredoka_500Medium',
  body: 'Nunito_400Regular',
  bodySemi: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
} as const;

/** In a window shorter than this the header takes fewer rows, to leave room for the field. Safari on most phones is shorter. */
export const TALL_PX = 740;

/**
 * For anything the player drags. In a phone browser a drag can also scroll the page, select text or open a menu,
 * and each of those takes the touch away and stops the hero. A web-only style, so other platforms get none.
 */
export const HOLD_STILL = (
  Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } : null
) as ViewStyle | null;
