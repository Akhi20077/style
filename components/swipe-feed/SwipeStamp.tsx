import { StyleSheet, Text, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

export type SwipeStampType = 'like' | 'skip' | 'save';

interface SwipeStampProps {
  type: SwipeStampType;
  opacity: SharedValue<number>;
}

const STAMP_CONFIG: Record<
  SwipeStampType,
  { label: string; color: string; borderColor: string; rotation: number }
> = {
  like: {
    label: 'LIKE',
    color: '#34D399',
    borderColor: 'rgba(52,211,153,0.9)',
    rotation: -12,
  },
  skip: {
    label: 'SKIP',
    color: '#F87171',
    borderColor: 'rgba(248,113,113,0.9)',
    rotation: 12,
  },
  save: {
    label: 'SAVED',
    color: '#F7B801',
    borderColor: 'rgba(247,184,1,0.9)',
    rotation: 0,
  },
};

export function SwipeStamp({ type, opacity }: SwipeStampProps) {
  const config = STAMP_CONFIG[type];
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { rotate: `${config.rotation}deg` },
      { scale: 0.85 + opacity.value * 0.15 },
    ],
  }));

  return (
    <Animated.View
      style={[styles.stamp, { borderColor: config.borderColor }, style]}
      pointerEvents="none"
    >
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    position: 'absolute',
    top: 48,
    alignSelf: 'center',
    borderWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    zIndex: 30,
  },
  label: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 3,
  },
});
