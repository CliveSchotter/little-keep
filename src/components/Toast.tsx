import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';

/** `bottom` lifts it clear of whatever sits along the bottom of the screen. */
export function Toast({ message, bottom = 18 }: { message: string | null; bottom?: number }) {
  const messageAt = useKidsStore((s) => s.messageAt);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    setShown(message);
    const t = setTimeout(() => setShown(null), 3200);
    return () => clearTimeout(t);
  }, [message, messageAt]);

  if (!shown) return null;
  return (
    <View style={[styles.toast, { bottom }]}>
      <Text style={styles.text}>{shown}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 40,
    pointerEvents: 'none',
    backgroundColor: colors.ink,
    borderRadius: 16,
    padding: 14,
  },
  text: {
    color: colors.white,
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    textAlign: 'center',
  },
});
