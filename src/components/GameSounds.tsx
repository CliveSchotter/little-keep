import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { getSoundsReady, setTune, stopSounds } from '../audio/effects';
import { tuneOn } from '../game/sounds';
import { useKidsStore } from '../store/kidsStore';
import { colors, fonts } from '../theme/theme';
import { BigButton } from './BigButton';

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

/** Opens the card where music and sounds are turned on and off, each by itself. */
export function SoundButton() {
  const music = useKidsStore((s) => s.music);
  const sound = useKidsStore((s) => s.sound);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={{ top: 6, bottom: 10, left: 4, right: 10 }}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Music and sounds"
      >
        <Text style={styles.icon}>{music || sound ? '🔊' : '🔇'}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <SoundCard onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function SoundCard({ onClose }: { onClose: () => void }) {
  const music = useKidsStore((s) => s.music);
  const sound = useKidsStore((s) => s.sound);
  const toggleMusic = useKidsStore((s) => s.toggleMusic);
  const toggleSound = useKidsStore((s) => s.toggleSound);
  return (
    <View style={styles.shade}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={styles.card}>
        <View style={styles.tiles}>
          <Tile picture="🎵" name="Music" on={music} onPress={toggleMusic} />
          <Tile picture="🔊" name="Sounds" on={sound} onPress={toggleSound} />
        </View>
        <View style={styles.own}>
          <Text style={styles.ownPicture}>🎧</Text>
          <Text style={styles.ownText}>Playing your own music? Turn Music off here.</Text>
        </View>
        <BigButton label="Done" tone="gold" onPress={onClose} />
      </View>
    </View>
  );
}

/** A picture that is bright when it is on, and grey with a red line through it when it is off. */
function Tile({ picture, name, on, onPress }: { picture: string; name: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tile, on ? styles.tileOn : styles.tileOff]}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={name}
    >
      <View style={styles.pictureBox}>
        <Text style={[styles.picture, !on && styles.faded]}>{picture}</Text>
        {on ? null : <View style={styles.slash} />}
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={[styles.state, { color: on ? '#2A6B34' : colors.inkSoft }]}>{on ? '✓ On' : 'Off'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 32, height: 30, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 19 },
  shade: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(43, 58, 66, 0.45)' },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: 18,
    gap: 16,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.gold,
    backgroundColor: colors.cream,
  },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: 22, borderWidth: 4 },
  tileOn: { borderColor: colors.meadowDeep, backgroundColor: '#DDF2DC' },
  tileOff: { borderColor: colors.border, backgroundColor: '#E9E6DD' },
  pictureBox: { width: 90, height: 84, alignItems: 'center', justifyContent: 'center' },
  picture: { fontSize: 58, lineHeight: 76 },
  faded: { opacity: 0.35 },
  slash: { position: 'absolute', width: 96, height: 8, borderRadius: 4, backgroundColor: '#D45A3C', transform: [{ rotate: '-45deg' }] },
  name: { fontFamily: fonts.display, fontSize: 21, color: colors.ink },
  state: { fontFamily: fonts.displaySemi, fontSize: 17 },
  own: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ownPicture: { fontSize: 26 },
  ownText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.inkSoft },
});
