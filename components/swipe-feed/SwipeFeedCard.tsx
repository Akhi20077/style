import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { FitPostFeedItem } from '../../types/posts';
import { OutfitCardImage } from './OutfitCardImage';
import { SwipeFeedCardMeta } from './SwipeFeedCardMeta';
import { SwipeStamp } from './SwipeStamp';

const SWIPE_THRESHOLD = 110;
const SWIPE_UP_THRESHOLD = 95;
const ROTATION_FACTOR = 0.065;
const EXIT_DURATION = 260;

const SPRING_CONFIG = {
  damping: 18,
  stiffness: 220,
  mass: 0.85,
};

interface SwipeFeedCardProps {
  post: FitPostFeedItem;
  width: number;
  height: number;
  isTop: boolean;
  stackIndex: number;
  onLike: (post: FitPostFeedItem) => void;
  onSkip: () => void;
  onSave: (post: FitPostFeedItem) => void;
}

export function SwipeFeedCard({
  post,
  width,
  height,
  isTop,
  stackIndex,
  onLike,
  onSkip,
  onSave,
}: SwipeFeedCardProps) {
  const [exploreMode, setExploreMode] = useState(false);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const likeOpacity = useSharedValue(0);
  const skipOpacity = useSharedValue(0);
  const saveOpacity = useSharedValue(0);

  useEffect(() => {
    if (!isTop) {
      translateX.value = 0;
      translateY.value = 0;
      likeOpacity.value = 0;
      skipOpacity.value = 0;
      saveOpacity.value = 0;
      setExploreMode(false);
    }
  }, [isTop, likeOpacity, saveOpacity, skipOpacity, translateX, translateY]);

  const finishLike = () => onLike(post);
  const finishSkip = () => onSkip();
  const finishSave = () => onSave(post);

  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .enabled(isTop && !exploreMode)
      .activeOffsetX([-18, 18])
      .activeOffsetY([-18, 18])
      .onUpdate((event) => {
        translateX.value = event.translationX;
        translateY.value = event.translationY;

        likeOpacity.value = interpolate(
          event.translationX,
          [0, SWIPE_THRESHOLD],
          [0, 1],
          Extrapolation.CLAMP,
        );
        skipOpacity.value = interpolate(
          event.translationX,
          [0, -SWIPE_THRESHOLD],
          [0, 1],
          Extrapolation.CLAMP,
        );
        saveOpacity.value = interpolate(
          event.translationY,
          [0, -SWIPE_UP_THRESHOLD],
          [0, 1],
          Extrapolation.CLAMP,
        );
      })
      .onEnd((event) => {
        if (
          event.translationY < -SWIPE_UP_THRESHOLD &&
          Math.abs(event.translationY) > Math.abs(event.translationX)
        ) {
          saveOpacity.value = withTiming(1, { duration: 120 });
          translateX.value = withTiming(0, { duration: EXIT_DURATION });
          translateY.value = withTiming(-height * 1.1, { duration: EXIT_DURATION }, (finished) => {
            if (finished) runOnJS(finishSave)();
          });
          return;
        }

        if (event.translationX > SWIPE_THRESHOLD) {
          likeOpacity.value = withTiming(1, { duration: 120 });
          translateX.value = withTiming(width * 1.3, { duration: EXIT_DURATION });
          translateY.value = withTiming(event.translationY, { duration: EXIT_DURATION }, (finished) => {
            if (finished) runOnJS(finishLike)();
          });
          return;
        }

        if (event.translationX < -SWIPE_THRESHOLD) {
          skipOpacity.value = withTiming(1, { duration: 120 });
          translateX.value = withTiming(-width * 1.3, { duration: EXIT_DURATION });
          translateY.value = withTiming(event.translationY, { duration: EXIT_DURATION }, (finished) => {
            if (finished) runOnJS(finishSkip)();
          });
          return;
        }

        translateX.value = withSpring(0, SPRING_CONFIG);
        translateY.value = withSpring(0, SPRING_CONFIG);
        likeOpacity.value = withSpring(0, SPRING_CONFIG);
        skipOpacity.value = withSpring(0, SPRING_CONFIG);
        saveOpacity.value = withSpring(0, SPRING_CONFIG);
      });
  }, [
    exploreMode,
    finishLike,
    finishSave,
    finishSkip,
    height,
    isTop,
    likeOpacity,
    saveOpacity,
    skipOpacity,
    translateX,
    translateY,
    width,
  ]);

  const cardStyle = useAnimatedStyle(() => {
    const baseScale = isTop ? 1 : interpolate(stackIndex, [1, 2], [0.96, 0.92], Extrapolation.CLAMP);
    const dragScale = isTop
      ? interpolate(
          Math.abs(translateX.value) + Math.abs(translateY.value),
          [0, 140],
          [1, 0.985],
          Extrapolation.CLAMP,
        )
      : 1;

    return {
      transform: [
        { translateX: isTop ? translateX.value : 0 },
        { translateY: isTop ? translateY.value : stackIndex * 10 },
        { rotate: isTop ? `${translateX.value * ROTATION_FACTOR}deg` : '0deg' },
        { scale: baseScale * dragScale },
      ],
      opacity: isTop ? 1 : interpolate(stackIndex, [1, 2], [0.92, 0.8], Extrapolation.CLAMP),
    };
  });

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.card,
          { width, height },
          cardStyle,
          Platform.select({
            ios: {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 16 },
              shadowOpacity: isTop ? 0.45 : 0.2,
              shadowRadius: 24,
            },
            android: { elevation: isTop ? 14 : 4 },
          }),
        ]}
      >
        <OutfitCardImage
          post={post}
          width={width}
          height={height}
          exploreMode={exploreMode}
          onExploreModeChange={setExploreMode}
          gesturesEnabled={isTop}
        />

        {isTop ? (
          <>
            <SwipeStamp type="like" opacity={likeOpacity} />
            <SwipeStamp type="skip" opacity={skipOpacity} />
            <View style={styles.saveStamp}>
              <SwipeStamp type="save" opacity={saveOpacity} />
            </View>
          </>
        ) : null}

        {!exploreMode ? <SwipeFeedCardMeta post={post} onSavePress={() => onSave(post)} /> : null}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  saveStamp: {
    position: 'absolute',
    top: 96,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
