import { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface BrandCarouselProps {
  brands: string[];
}

const SEPARATOR = '   ·   ';

export function BrandCarousel({ brands }: BrandCarouselProps) {
  const translateX = useSharedValue(0);
  const [segmentWidth, setSegmentWidth] = useState(0);

  const label = brands.join(SEPARATOR);

  useEffect(() => {
    if (segmentWidth <= 0 || brands.length <= 1) {
      translateX.value = 0;
      return;
    }

    translateX.value = 0;
    translateX.value = withRepeat(
      withTiming(-segmentWidth, {
        duration: Math.max(segmentWidth * 16, 6000),
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [brands, label, segmentWidth, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const onSegmentLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0 && width !== segmentWidth) {
      setSegmentWidth(width);
    }
  };

  if (!brands.length) return null;

  return (
    <View style={styles.clip}>
      <Animated.View style={[styles.row, animatedStyle]}>
        <View style={styles.segment} onLayout={onSegmentLayout}>
          <Text style={styles.text}>{label}</Text>
        </View>
        {brands.length > 1 ? (
          <View style={styles.segment}>
            <Text style={styles.text}>{label}</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    height: 28,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: '#F5F5F5',
  },
});
