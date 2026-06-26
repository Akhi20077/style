import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef } from 'react';
import { Dimensions, Platform, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Moodboard } from '../../types/feed';
import { FeedFilters, FilterFacets } from '../../types/filters';
import { DiscoverTopBar } from './DiscoverTopBar';
import { MoodboardPage } from './MoodboardPage';
import { SwipeHint } from './SwipeHint';
import { useOnboarding } from '../../contexts/OnboardingContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SWIPE_THRESHOLD = 64;
const VELOCITY_THRESHOLD = 580;

interface SwipeRefreshFeedProps {
  board: Moodboard;
  boardIndex: number;
  onRefresh: () => Promise<boolean>;
  refreshing: boolean;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  filters: FeedFilters;
  onFiltersChange: (filters: FeedFilters) => void;
  filterFacets: FilterFacets;
}

function triggerHaptic(style: 'light' | 'medium' | 'success') {
  if (Platform.OS === 'web') return;

  try {
    if (style === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }

    Haptics.impactAsync(
      style === 'light'
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium,
    );
  } catch {
    // Haptics unavailable on some simulators
  }
}

export function SwipeRefreshFeed({
  board,
  boardIndex,
  onRefresh,
  refreshing,
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  filterFacets,
}: SwipeRefreshFeedProps) {
  const { isOnboarding, recordScroll } = useOnboarding();
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const progress = useSharedValue(0);
  const peekOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const isRefreshing = useSharedValue(false);
  const successOpacity = useSharedValue(0);

  useEffect(() => {
    isRefreshing.value = refreshing;
  }, [refreshing, isRefreshing]);

  const resetGesture = useCallback(() => {
    translateY.value = withTiming(0, { duration: 220 });
    scale.value = withTiming(1, { duration: 220 });
    progress.value = withTiming(0, { duration: 180 });
    peekOpacity.value = withTiming(0, { duration: 200 });
  }, [translateY, scale, progress, peekOpacity]);

  const playEnterAnimation = useCallback(() => {
    translateY.value = SCREEN_HEIGHT * 0.04;
    scale.value = 0.98;
    translateY.value = withTiming(0, { duration: 280 });
    scale.value = withTiming(1, { duration: 280 });
    progress.value = withTiming(0, { duration: 220 });
    peekOpacity.value = withTiming(0, { duration: 250 });

    flashOpacity.value = withSequence(
      withTiming(0.25, { duration: 120 }),
      withTiming(0, { duration: 400 }),
    );

    successOpacity.value = withSequence(
      withTiming(1, { duration: 180 }),
      withDelay(900, withTiming(0, { duration: 350 })),
    );
  }, [translateY, scale, progress, peekOpacity, flashOpacity, successOpacity]);

  const handleRefresh = useCallback(() => {
    if (isRefreshing.value) return;

    isRefreshing.value = true;
    triggerHaptic('medium');

    translateY.value = withTiming(-SCREEN_HEIGHT * 0.85, { duration: 300 });
    scale.value = withTiming(0.97, { duration: 260 });
    peekOpacity.value = withTiming(1, { duration: 200 });

    onRefreshRef
      .current()
      .then((didRefresh) => {
        if (!didRefresh) {
          resetGesture();
          return;
        }
        playEnterAnimation();
        triggerHaptic('success');
        recordScroll();
      })
      .catch(() => {
        resetGesture();
      })
      .finally(() => {
        isRefreshing.value = false;
      });
  }, [isRefreshing, translateY, scale, peekOpacity, playEnterAnimation, resetGesture, recordScroll]);

  const onSwipeCommit = useCallback(() => {
    triggerHaptic('light');
    handleRefresh();
  }, [handleRefresh]);

  const pan = Gesture.Pan()
    .activeOffsetY([-36, 36])
    .failOffsetX([-28, 28])
    .enabled(!refreshing)
    .onUpdate((event) => {
      if (isRefreshing.value) return;

      if (event.translationY < 0) {
        const drag = event.translationY * 0.62;
        translateY.value = drag;
        scale.value = interpolate(drag, [0, -200], [1, 0.97], Extrapolation.CLAMP);
        progress.value = interpolate(
          drag,
          [0, -SWIPE_THRESHOLD],
          [0, 1],
          Extrapolation.CLAMP,
        );
        peekOpacity.value = interpolate(
          drag,
          [0, -SWIPE_THRESHOLD * 1.5],
          [0, 0.85],
          Extrapolation.CLAMP,
        );
      }
    })
    .onEnd((event) => {
      if (isRefreshing.value) return;

      const shouldRefresh =
        event.translationY < -SWIPE_THRESHOLD ||
        event.velocityY < -VELOCITY_THRESHOLD;

      if (shouldRefresh) {
        runOnJS(onSwipeCommit)();
      } else {
        runOnJS(resetGesture)();
      }
    });

  const boardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  const hintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.25, 1], [0.4, 0.75, 1]),
    transform: [
      {
        translateY: interpolate(progress.value, [0, 1], [10, -6]),
      },
    ],
  }));

  const peekStyle = useAnimatedStyle(() => ({
    opacity: peekOpacity.value,
    transform: [
      {
        translateY: interpolate(progress.value, [0, 1], [120, -40]),
      },
    ],
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  const successStyle = useAnimatedStyle(() => ({
    opacity: successOpacity.value,
    transform: [
      {
        translateY: interpolate(successOpacity.value, [0, 1], [8, 0]),
      },
    ],
  }));

  return (
    <View className="flex-1 bg-style-bg">
      <Animated.View
        className="absolute inset-0"
        style={peekStyle}
        pointerEvents="none"
      >
        <LinearGradient
          colors={['transparent', 'rgba(118,120,237,0.12)', 'rgba(247,184,1,0.08)']}
          locations={[0, 0.55, 1]}
          style={{ flex: 1 }}
        />
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[{ flex: 1 }, boardStyle]}>
          <MoodboardPage
            board={board}
            boardIndex={boardIndex}
            height={SCREEN_HEIGHT}
          />
        </Animated.View>
      </GestureDetector>

      <DiscoverTopBar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        filters={filters}
        onFiltersChange={onFiltersChange}
        filterFacets={filterFacets}
        onboardingLocked={isOnboarding}
      />

      <Animated.View
        className="pointer-events-none absolute inset-0 bg-style-periwinkle"
        style={flashStyle}
      />

      <Animated.View
        className="absolute bottom-36 left-0 right-0 items-center"
        style={successStyle}
        pointerEvents="none"
      >
        <View className="rounded-full border border-style-periwinkle/30 bg-style-surface/90 px-4 py-2">
          <Animated.Text className="text-[11px] font-semibold tracking-wide text-style-periwinkle">
            Fresh board loaded
          </Animated.Text>
        </View>
      </Animated.View>

      <Animated.View
        className="absolute bottom-28 left-0 right-0 items-center"
        style={hintStyle}
        pointerEvents="none"
      >
        <SwipeHint progress={progress} refreshing={refreshing} />
      </Animated.View>
    </View>
  );
}
