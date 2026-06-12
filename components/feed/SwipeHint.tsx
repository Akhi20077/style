import { useEffect } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const BAR_WIDTH = 80;

interface SwipeHintProps {
  progress: SharedValue<number>;
  refreshing: boolean;
}

export function SwipeHint({ progress, refreshing }: SwipeHintProps) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 800 }),
        withTiming(0, { duration: 800 }),
      ),
      -1,
      false,
    );
  }, [pulse]);

  const barStyle = useAnimatedStyle(() => ({
    width: Math.max(8, progress.value * BAR_WIDTH),
    opacity: 0.5 + progress.value * 0.5,
  }));

  const chevronStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + pulse.value * 0.55 + progress.value * 0.2,
    transform: [{ translateY: -pulse.value * 5 - progress.value * 3 }],
  }));

  if (refreshing) {
    return (
      <View className="items-center gap-2">
        <View className="h-[2px] w-20 overflow-hidden rounded-full bg-style-border">
          <View className="h-full w-1/2 rounded-full bg-style-periwinkle" />
        </View>
        <Animated.Text className="text-[10px] font-semibold uppercase tracking-[2px] text-style-periwinkle">
          Curating...
        </Animated.Text>
      </View>
    );
  }

  return (
    <View className="items-center gap-2.5">
      <View
        className="h-[3px] overflow-hidden rounded-full bg-style-border/80"
        style={{ width: BAR_WIDTH }}
      >
        <Animated.View className="h-full rounded-full overflow-hidden" style={barStyle}>
          <LinearGradient
            colors={['#7678ED', '#F7B801']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={{ width: BAR_WIDTH, height: 3 }}
          />
        </Animated.View>
      </View>
      <Animated.Text
        style={chevronStyle}
        className="text-[10px] font-semibold uppercase tracking-[2px] text-style-muted"
      >
        ↑ Swipe for more
      </Animated.Text>
    </View>
  );
}
