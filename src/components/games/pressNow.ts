import { Platform, type ViewProps } from 'react-native';

/**
 * Props for a View that must answer the moment it is touched, with either thumb.
 * Pressable waits a little and drops very quick taps on the web, and only follows one finger at a time.
 */
export function pressNow(act: () => void): ViewProps {
  return Platform.OS === 'web' ? { onPointerDown: act } : { onTouchStart: act };
}
