import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { Product } from '../../types/feed';
import { SavedProductCard } from '../saved/SavedProductCard';

const GAP = 12;
const HORIZONTAL_PADDING = 16;

interface ProfileSavedGridProps {
  posts: Product[];
  isOwnProfile?: boolean;
  onRemove?: (product: Product) => void;
  onAddToCollection?: (product: Product) => void;
  onLongPressProduct?: (product: Product) => void;
  emptyLabel?: string;
}

export function ProfileSavedGrid({
  posts,
  isOwnProfile = false,
  onRemove,
  onAddToCollection,
  onLongPressProduct,
  emptyLabel = 'No saved items yet',
}: ProfileSavedGridProps) {
  if (!posts.length) {
    return (
      <View style={styles.empty}>
        <Ionicons name="bookmark-outline" size={48} color="#6B6B6B" />
        <Text style={styles.emptyTitle}>{emptyLabel}</Text>
        <Text style={styles.emptySubtitle}>
          {isOwnProfile
            ? 'Tap any product on Discover to save it, then add it to a collection.'
            : 'Nothing saved here yet.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {posts.map((product) => (
        <SavedProductCard
          key={product.id}
          product={product}
          onRemove={isOwnProfile && onRemove ? () => onRemove(product) : undefined}
          onAddToCollection={
            isOwnProfile && onAddToCollection
              ? () => onAddToCollection(product)
              : undefined
          }
          onLongPress={onLongPressProduct ? () => onLongPressProduct(product) : undefined}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 16,
    gap: GAP,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
    textAlign: 'center',
  },
});
