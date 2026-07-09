import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Dimensions, Platform, Text, View } from 'react-native';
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
import { useEvents } from '../../contexts/EventsContext';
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
  searchLoading?: boolean;
  isSearchMode?: boolean;
  isSimilarMode?: boolean;
  similarLabel?: string;
  onClearDiscoveryMode?: () => void;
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
  searchLoading = false,
  isSearchMode = false,
  isSimilarMode = false,
  similarLabel,
  onClearDiscoveryMode,
}: SwipeRefreshFeedProps) {
  const { isOnboarding, recordScroll } = useOnboarding();
  const { trackEvent } = useEvents();
  const onRefreshRef = useRef(onRefresh);
  const boardRef = useRef(board);
  const refreshingRef = useRef(refreshing);
  onRefreshRef.current = onRefresh;
  boardRef.current = board;
  refreshingRef.current = refreshing;

  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const progress = useSharedValue(0);
  const peekOpacity = useSharedValue(0);
  const flashOpacity = useSharedValue(0);
  const successOpacity = useSharedValue(0);
  const isLocked = useSharedValue(false);

  const resetGesture = useCallback(() => {
    translateY.value = withTiming(0, { duration: 220 });
    scale.value = withTiming(1, { duration: 220 });
    progress.value = withTiming(0, { duration: 180 });
    peekOpacity.value = withTiming(0, { duration: 200 });
  }, [translateY, scale, progress, peekOpacity]);

  const resetGestureRef = useRef(resetGesture);
  resetGestureRef.current = resetGesture;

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
    if (refreshingRef.current) {
      resetGesture();
      return;
    }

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
        for (const product of boardRef.current.products) {
          void trackEvent('carousel_swipe', product.id);
        }
        playEnterAnimation();
        triggerHaptic('success');
        recordScroll();
      })
      .catch(() => {
        resetGesture();
      });
  }, [translateY, scale, peekOpacity, resetGesture, recordScroll, trackEvent, playEnterAnimation]);

  const handleRefreshRef = useRef(handleRefresh);
  handleRefreshRef.current = handleRefresh;

  const runResetGesture = useCallback(() => {
    resetGestureRef.current();
  }, []);

  const runSwipeCommit = useCallback(() => {
    triggerHaptic('light');
    handleRefreshRef.current();
  }, []);

  useEffect(() => {
    isLocked.value = refreshing;
  }, [refreshing, isLocked]);

  useEffect(() => {
    translateY.value = 0;
    scale.value = 1;
    progress.value = 0;
    peekOpacity.value = 0;
    isLocked.value = false;
  }, [board.id, translateY, scale, progress, peekOpacity, isLocked]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .maxPointers(1)
        .activeOffsetY([-24, 24])
        .failOffsetX([-20, 20])
        .onUpdate((event) => {
          if (isLocked.value) return;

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
          if (isLocked.value) {
            runOnJS(runResetGesture)();
            return;
          }

          const shouldRefresh =
            event.translationY < -SWIPE_THRESHOLD ||
            event.velocityY < -VELOCITY_THRESHOLD;

          if (shouldRefresh) {
            runOnJS(runSwipeCommit)();
          } else {
            runOnJS(runResetGesture)();
          }
        }),
    [isLocked, peekOpacity, progress, runResetGesture, runSwipeCommit, scale, translateY],
  );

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

      <GestureDetector key={board.id} gesture={panGesture}>
        <View style={{ flex: 1 }}>
          <Animated.View style={[{ flex: 1 }, boardStyle]}>
            <MoodboardPage
              board={board}
              boardIndex={boardIndex}
              height={SCREEN_HEIGHT}
            />
          </Animated.View>
        </View>
      </GestureDetector>

      <DiscoverTopBar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        filters={filters}
        onFiltersChange={onFiltersChange}
        filterFacets={filterFacets}
        searchLoading={searchLoading}
        onboardingLocked={isOnboarding}
        isSimilarMode={isSimilarMode}
        similarLabel={similarLabel}
        onClearDiscoveryMode={onClearDiscoveryMode}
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
        {isSearchMode ? (
          <View className="rounded-full border border-style-periwinkle/25 bg-style-surface/90 px-4 py-2">
            <Text className="text-[11px] font-medium text-style-muted">
              Tap to save · Double-tap to shop · Hold for options
            </Text>
          </View>
        ) : (
          <SwipeHint progress={progress} refreshing={refreshing} />
        )}
      </Animated.View>
    </View>
  );
}
