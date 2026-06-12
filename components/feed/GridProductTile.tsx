import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { useSaved } from '../../contexts/SavedContext';
import { Product } from '../../types/feed';

interface GridProductTileProps {
  product: Product;
  size: number;
}

export function GridProductTile({ product, size }: GridProductTileProps) {
  const { isSaved, toggleSave } = useSaved();
  const saved = isSaved(product.id);

  return (
    <Pressable
      onPress={() => toggleSave(product)}
      style={{ width: size, height: size * 1.25 }}
      className="overflow-hidden border border-style-border/60 bg-style-surface"
    >
      <Image
        source={{ uri: product.imageUrl }}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        transition={200}
      />

      {saved && (
        <View className="absolute right-1.5 top-1.5 rounded-full bg-black/50 p-1">
          <Ionicons name="bookmark" size={12} color="#7678ED" />
        </View>
      )}
    </Pressable>
  );
}
