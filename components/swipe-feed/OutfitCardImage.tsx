import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FitPostFeedItem, PostTag } from '../../types/posts';
import { ExploreHotspot } from './ExploreHotspot';
import { ProductExploreSheet } from './ProductExploreSheet';

interface OutfitCardImageProps {
  post: FitPostFeedItem;
  width: number;
  height: number;
  exploreMode: boolean;
  onExploreModeChange: (active: boolean) => void;
  gesturesEnabled: boolean;
}

export function OutfitCardImage({
  post,
  width,
  height,
  exploreMode,
  onExploreModeChange,
  gesturesEnabled,
}: OutfitCardImageProps) {
  const [selectedTag, setSelectedTag] = useState<PostTag | null>(null);

  const getTagPosition = useCallback(
    (tag: PostTag, index: number) => {
      if (tag.positionX != null && tag.positionY != null) {
        return {
          x: tag.positionX * width,
          y: tag.positionY * height,
        };
      }

      const count = post.tags.length || 1;
      const spacing = width / (count + 1);
      return {
        x: spacing * (index + 1),
        y: height * 0.62,
      };
    },
    [height, post.tags.length, width],
  );

  const hotspots = useMemo(
    () =>
      post.tags.map((tag, index) => ({
        tag,
        ...getTagPosition(tag, index),
      })),
    [getTagPosition, post.tags],
  );

  const handleImagePress = () => {
    if (!gesturesEnabled) return;
    if (exploreMode) return;
    if (post.tags.length > 0) {
      onExploreModeChange(true);
    }
  };

  const handleBackdropPress = () => {
    setSelectedTag(null);
    onExploreModeChange(false);
  };

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={exploreMode ? handleBackdropPress : handleImagePress}
      >
        <Image source={{ uri: post.imageUrl }} style={styles.image} contentFit="cover" />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.72)']}
          locations={[0, 0.55, 1]}
          style={styles.gradient}
          pointerEvents="none"
        />
      </Pressable>

      {exploreMode
        ? hotspots.map(({ tag, x, y }, index) => (
            <ExploreHotspot
              key={tag.id}
              x={x}
              y={y}
              index={index}
              onPress={() => setSelectedTag(tag)}
            />
          ))
        : null}

      <ProductExploreSheet
        tag={selectedTag}
        visible={Boolean(selectedTag)}
        onClose={() => setSelectedTag(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: '#141414',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
});
