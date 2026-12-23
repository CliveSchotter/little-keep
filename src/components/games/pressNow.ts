import { useEffect, useMemo, useRef } from 'react';
import { Platform, type GestureResponderEvent, type ViewProps } from 'react-native';

const web = Platform.OS === 'web';

/**
 * Props for a View that must answer the moment it is touched, with either thumb.
 * Pressable waits a little and drops very quick taps on the web, and only follows one finger at a time.
 */
export function pressNow(act: () => void): ViewProps {
  return web ? { onPointerDown: act } : { onTouchStart: act };
}

export type Swipe = 'left' | 'right' | 'up' | 'tap';
/** Short, so the sled moves while the thumb is still going. */
const SWIPE_PX = 22;

/** Tells which way a finger goes as soon as it is clear, once per touch. `x` is where it went down. */
export function useSwipe(act: (way: Swipe, x: number) => void): ViewProps {
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });
  return useMemo(() => {
    let from: { x: number; y: number } | null = null;
    const spot = (e: { nativeEvent: object }) => {
      const { pageX = 0, pageY = 0 } = e.nativeEvent as Partial<GestureResponderEvent['nativeEvent']>;
      return { x: pageX, y: pageY };
    };
    const down = (e: { nativeEvent: object }) => {
      from = spot(e);
    };
    const move = (e: { nativeEvent: object }) => {
      if (!from) return;
      const at = spot(e);
      const dx = at.x - from.x;
      const dy = at.y - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
      if (Math.abs(dx) > Math.abs(dy)) latest.current(dx < 0 ? 'left' : 'right', from.x);
      else if (dy < 0) latest.current('up', from.x);
      from = null;
    };
    const up = () => {
      if (from) latest.current('tap', from.x);
      from = null;
    };
    const lost = () => {
      from = null;
    };
    return web
      ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: lost, onPointerLeave: lost }
      : { onTouchStart: down, onTouchMove: move, onTouchEnd: up, onTouchCancel: lost };
  }, []);
}
