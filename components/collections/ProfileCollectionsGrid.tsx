import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CollectionSummary } from '../../types/collections';
import { CollectionCard } from './CollectionCard';

interface ProfileCollectionsGridProps {
  collections: CollectionSummary[];
  isOwnProfile: boolean;
  onCollectionPress: (collectionId: string) => void;
  onCreatePress?: () => void;
}

export function ProfileCollectionsGrid({
  collections,
  isOwnProfile,
  onCollectionPress,
  onCreatePress,
}: ProfileCollectionsGridProps) {
  if (!collections.length && !isOwnProfile) {
    return (
      <View style={styles.empty}>
        <Ionicons name="albums-outline" size={48} color="#6B6B6B" />
        <Text style={styles.emptyTitle}>No collections yet</Text>
        <Text style={styles.emptySubtitle}>This user hasn&apos;t created any collections.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isOwnProfile && onCreatePress ? (
        <Pressable onPress={onCreatePress} style={styles.createCard}>
          <View style={styles.createIcon}>
            <Ionicons name="add" size={28} color="#7678ED" />
          </View>
          <Text style={styles.createLabel}>New collection</Text>
        </Pressable>
      ) : null}

      {collections.map((collection) => (
        <CollectionCard
          key={collection.id}
          collection={collection}
          onPress={() => onCollectionPress(collection.id)}
        />
      ))}

      {isOwnProfile && collections.length === 0 ? (
        <View style={styles.emptyInline}>
          <Text style={styles.emptySubtitle}>
            Create a collection like &quot;Summer 2026&quot; and add pieces you love.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  createCard: {
    width: 148,
    gap: 10,
  },
  createIcon: {
    width: 148,
    height: 148,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderStyle: 'dashed',
    backgroundColor: '#141414',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7678ED',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
    gap: 8,
  },
  emptyInline: {
    width: '100%',
    paddingTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
    textAlign: 'center',
  },
});
