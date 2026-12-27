import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { getSoundsReady, setTune, stopSounds } from '../audio/effects';
import { tuneOn } from '../game/sounds';
import { useKidsStore } from '../store/kidsStore';

/** Loads the sounds and keeps the camp's tune in step with the game. */
export function GameSounds() {
  const on = useKidsStore(tuneOn);
  const quiet = useKidsStore((s) => !s.sound || Boolean(s.playing) || Boolean(s.scene));

  useEffect(() => getSoundsReady(), []);
  useEffect(() => {
    setTune(on);
    return () => setTune(false);
  }, [on]);
  useEffect(() => {
    if (quiet) stopSounds();
  }, [quiet]);

  return null;
}

/** Every sound in the game on or off, Old Quill's voice too. */
export function SoundButton() {
  const sound = useKidsStore((s) => s.sound);
  const toggle = useKidsStore((s) => s.toggleSound);
  return (
    <Pressable
      onPress={toggle}
      hitSlop={{ top: 6, bottom: 10, left: 4, right: 10 }}
      style={styles.button}
      accessibilityRole="switch"
      accessibilityState={{ checked: sound }}
      accessibilityLabel="Sound"
    >
      <Text style={styles.icon}>{sound ? '🔊' : '🔇'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 32, height: 30, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 19 },
});
