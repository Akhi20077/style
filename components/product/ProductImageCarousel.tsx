import { Image } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  View,
  ViewToken,
} from 'react-native';
import { trackEvent } from '../../lib/events';

interface ProductImageCarouselProps {
  images: string[];
  width: number;
  height: number;
  productId?: string;
}

export function ProductImageCarousel({
  images,
  width,
  height,
  productId,
}: ProductImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const lastSwipeIndexRef = useRef(0);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const nextIndex = viewableItems[0]?.index;
      if (typeof nextIndex === 'number') {
        setActiveIndex(nextIndex);
      }
    },
    [],
  );

  const handleSwipe = useCallback(
    (index: number) => {
      if (!productId || index === lastSwipeIndexRef.current) return;
      lastSwipeIndexRef.current = index;
      void trackEvent('carousel_swipe', productId, {
        metadata: { image_index: index },
      });
    },
    [productId],
  );

  if (images.length <= 1) {
    return (
      <Image
        source={{ uri: images[0] }}
        style={{ width, height }}
        contentFit="cover"
        transition={200}
      />
    );
  }

  return (
    <View style={{ width, height }}>
      <FlatList
        data={images}
        keyExtractor={(uri, index) => `${uri}-${index}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        decelerationRate="fast"
        snapToInterval={width}
        snapToAlignment="start"
        disableIntervalMomentum
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        onMomentumScrollEnd={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const index = Math.round(event.nativeEvent.contentOffset.x / width);
          setActiveIndex(index);
          handleSwipe(index);
        }}
        renderItem={({ item }) => (
          <Image
            source={{ uri: item }}
            style={{ width, height }}
            contentFit="cover"
            transition={200}
          />
        )}
      />

      <View className="absolute bottom-2 left-0 right-0 flex-row items-center justify-center gap-1">
        {images.map((uri, index) => (
          <View
            key={`${uri}-dot-${index}`}
            className={`h-1.5 rounded-full ${
              index === activeIndex ? 'w-3 bg-gray-400' : 'w-1.5 bg-gray-600'
            }`}
          />
        ))}
      </View>
    </View>
  );
}
