import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { Product } from '../../types/feed';
import { SavedProductCard } from '../saved/SavedProductCard';

const GAP = 12;
const HORIZONTAL_PADDING = 16;

interface ProfileSavedGridProps {
  posts: Product[];
  isOwnProfile?: boolean;
  onRemove?: (product: Product) => void;
  emptyLabel?: string;
}

export function ProfileSavedGrid({
  posts,
  isOwnProfile = false,
  onRemove,
  emptyLabel = 'No saved items yet',
}: ProfileSavedGridProps) {
  if (!posts.length) {
    return (
      <View className="items-center px-8 py-12">
        <Ionicons name="bookmark-outline" size={48} color="#6B6B6B" />
        <Text className="mt-4 text-center text-base font-medium text-style-text">
          {emptyLabel}
        </Text>
        <Text className="mt-2 text-center text-sm leading-5 text-style-muted">
          {isOwnProfile
            ? 'Tap any product on Discover to build your collection.'
            : 'Nothing saved here yet.'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: HORIZONTAL_PADDING,
        gap: GAP,
      }}
    >
      {posts.map((product) => (
        <SavedProductCard
          key={product.id}
          product={product}
          onRemove={
            isOwnProfile && onRemove ? () => onRemove(product) : undefined
          }
        />
      ))}
    </View>
  );
}
