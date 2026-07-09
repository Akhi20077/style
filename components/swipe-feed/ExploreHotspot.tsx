import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface ExploreHotspotProps {
  x: number;
  y: number;
  index: number;
  onPress: () => void;
}

export function ExploreHotspot({ x, y, index, onPress }: ExploreHotspotProps) {
  const scale = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    scale.value = withDelay(index * 80, withTiming(1, { duration: 280 }));
    pulse.value = withDelay(
      index * 80,
      withRepeat(
        withSequence(withTiming(1.35, { duration: 900 }), withTiming(1, { duration: 900 })),
        -1,
        false,
      ),
    );
  }, [index, pulse, scale]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: scale.value,
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value * scale.value }],
    opacity: 0.35 * scale.value,
  }));

  return (
    <Pressable onPress={onPress} style={[styles.hit, { left: x - 22, top: y - 22 }]}>
      <Animated.View style={[styles.ring, ringStyle]} />
      <Animated.View style={[styles.dot, dotStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  ring: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(118,120,237,0.2)',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#7678ED',
  },
});
