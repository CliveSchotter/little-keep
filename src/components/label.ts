import { createContext, useContext } from 'react';

/** How big the field is drawn, see `drawScale` in src/game/town.ts. */
export const FieldScale = createContext(1);

/** Font size of a name on the field that stays as big on the screen when the field is drawn smaller. */
export function nameSize(size: number, scale: number) {
  return { fontSize: size / scale };
}

/** The same for what stands inside a square: it only grows as far as the square has room. */
export function amountSize(size: number, lineHeight: number, scale: number) {
  return { fontSize: size / Math.sqrt(scale), lineHeight: lineHeight / Math.cbrt(scale) };
}

export function useFieldScale() {
  return useContext(FieldScale);
}
