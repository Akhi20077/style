import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CollectionSummary } from '../../types/collections';
import { CollectionCover } from './CollectionCover';

const COVER_SIZE = 148;

interface CollectionCardProps {
  collection: CollectionSummary;
  onPress: () => void;
}

export function CollectionCard({ collection, onPress }: CollectionCardProps) {
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <CollectionCover images={collection.previewImages} size={COVER_SIZE} />
      <View style={styles.meta}>
        <Text style={styles.name} numberOfLines={2}>
          {collection.name}
        </Text>
        <Text style={styles.count}>
          {collection.itemCount} {collection.itemCount === 1 ? 'item' : 'items'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: COVER_SIZE,
    gap: 10,
  },
  meta: {
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
    lineHeight: 18,
  },
  count: {
    fontSize: 12,
    color: '#6B6B6B',
  },
});
