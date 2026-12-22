import { StyleSheet, View } from 'react-native';
import type { MapDef } from '../data/campaign';

type Props = { map: MapDef; width: number; height: number; now: number };

/** The light of the map, and snow on the colder ones. Lies over the field and under the buttons. */
export function Weather({ map, width, height, now }: Props) {
  if (!map.tint && !map.snow) return null;
  return (
    <View style={[styles.cover, { backgroundColor: map.tint }]}>
      {Array.from({ length: map.snow ?? 0 }, (_, i) => {
        const speed = 26 + ((i * 7) % 5) * 7;
        const size = 4 + (i % 3) * 2;
        const fall = ((now / 1000) * speed + i * 97) % (height + 20);
        const sway = Math.sin(now / 900 + i) * 12;
        return (
          <View
            key={i}
            style={[styles.flake, { left: ((i * 83) % Math.max(1, width)) + sway, top: fall - 10, width: size, height: size, borderRadius: size / 2 }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 3, overflow: 'hidden', pointerEvents: 'none' },
  flake: { position: 'absolute', backgroundColor: 'rgba(255, 255, 255, 0.85)' },
});
