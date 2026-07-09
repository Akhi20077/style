import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  LayoutChangeEvent,
  NativeSyntheticEvent,
  Platform,
  StyleSheet,
  Text,
  TextLayoutEventData,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface BrandCarouselProps {
  brands: string[];
}

const SEPARATOR = '   ·   ';
const EDGE_PAD = 12;
const FADE_WIDTH = 20;
const ROW_HEIGHT = 32;
const BG_COLOR = 'rgba(10,10,10,0.98)';

export function BrandCarousel({ brands }: BrandCarouselProps) {
  const translateX = useSharedValue(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [labelWidth, setLabelWidth] = useState(0);

  const label = brands.join(SEPARATOR);
  const visibleWidth = Math.max(containerWidth - EDGE_PAD * 2, 0);
  const shouldScroll = labelWidth > visibleWidth + 2;

  useEffect(() => {
    cancelAnimation(translateX);

    if (!shouldScroll || labelWidth <= 0) {
      translateX.value = 0;
      return;
    }

    translateX.value = 0;
    translateX.value = withRepeat(
      withTiming(-labelWidth, {
        duration: Math.max(labelWidth * 14, 5500),
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [label, labelWidth, shouldScroll, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const onContainerLayout = (event: LayoutChangeEvent) => {
    const width = Math.round(event.nativeEvent.layout.width);
    if (width > 0) {
      setContainerWidth((current) => (current === width ? current : width));
    }
  };

  const onLabelLayout = (event: NativeSyntheticEvent<TextLayoutEventData>) => {
    const width = Math.ceil(
      event.nativeEvent.lines.reduce((max, line) => Math.max(max, line.width), 0),
    );
    if (width > 0) {
      setLabelWidth((current) => (current === width ? current : width));
    }
  };

  if (!brands.length) return null;

  return (
    <View style={styles.wrapper} onLayout={onContainerLayout}>
      <Text
        pointerEvents="none"
        style={[styles.text, styles.measureText]}
        onTextLayout={onLabelLayout}
      >
        {label}
      </Text>

      <View style={styles.clip}>
        <Animated.View
          style={[
            styles.track,
            shouldScroll ? animatedStyle : styles.trackCentered,
          ]}
        >
          <Text style={styles.text}>{label}</Text>
          {shouldScroll ? <Text style={styles.text}>{label}</Text> : null}
        </Animated.View>
      </View>

      {shouldScroll ? (
        <>
          <LinearGradient
            pointerEvents="none"
            colors={[BG_COLOR, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fadeLeft}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['transparent', BG_COLOR]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fadeRight}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: ROW_HEIGHT,
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
  },
  measureText: {
    position: 'absolute',
    top: -9999,
    left: 0,
    opacity: 0,
  },
  clip: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: EDGE_PAD,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  trackCentered: {
    justifyContent: 'center',
    width: '100%',
  },
  text: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#F5F5F5',
    flexShrink: 0,
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
  },
  fadeLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: FADE_WIDTH,
    zIndex: 1,
  },
  fadeRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: FADE_WIDTH,
    zIndex: 1,
  },
});
