import { Image } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  View,
  ViewToken,
} from 'react-native';

interface ProductImageCarouselProps {
  images: string[];
  width: number;
  height: number;
}

export function ProductImageCarousel({ images, width, height }: ProductImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const nextIndex = viewableItems[0]?.index;
      if (typeof nextIndex === 'number') {
        setActiveIndex(nextIndex);
      }
    },
    [],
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
              index === activeIndex ? 'w-3 bg-white' : 'w-1.5 bg-white/45'
            }`}
          />
        ))}
      </View>
    </View>
  );
}
