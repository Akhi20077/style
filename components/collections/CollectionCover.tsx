import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { THUMB_IMAGE_WIDTH, sizedImageUrl } from '../../lib/imageUrl';

interface CollectionCoverProps {
  images: string[];
  size: number;
}

export function CollectionCover({ images, size }: CollectionCoverProps) {
  if (images.length === 0) {
    return (
      <LinearGradient
        colors={['#3D348B', '#7678ED', '#F7B801']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.cover, { width: size, height: size }]}
      />
    );
  }

  if (images.length === 1) {
    return (
      <Image
        source={{ uri: sizedImageUrl(images[0], THUMB_IMAGE_WIDTH) }}
        style={[styles.cover, { width: size, height: size }]}
        contentFit="cover"
      />
    );
  }

  const cellSize = size / 2;

  return (
    <View style={[styles.cover, { width: size, height: size }]}>
      {images.slice(0, 4).map((uri, index) => (
        <Image
          key={`${uri}-${index}`}
          source={{ uri: sizedImageUrl(uri, THUMB_IMAGE_WIDTH) }}
          style={{
            width: cellSize,
            height: cellSize,
            position: 'absolute',
            top: index < 2 ? 0 : cellSize,
            left: index % 2 === 0 ? 0 : cellSize,
          }}
          contentFit="cover"
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#1C1C1C',
  },
});
