import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { Product } from '../../types/feed';

const GRID_GAP = 1;
const NUM_COLUMNS = 3;
const SCREEN_WIDTH = Dimensions.get('window').width;
const TILE_SIZE = (SCREEN_WIDTH - GRID_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface ProfilePostsGridProps {
  posts: Product[];
  emptyLabel?: string;
}

export function ProfilePostsGrid({
  posts,
  emptyLabel = 'No saved items yet',
}: ProfilePostsGridProps) {
  const router = useRouter();

  if (!posts.length) {
    return (
      <View style={styles.emptyState}>
        <Ionicons name="grid-outline" size={48} color="#6B6B6B" />
        <Text style={styles.emptyTitle}>{emptyLabel}</Text>
        <Text style={styles.emptySubtitle}>
          Items you save on Discover will show up here.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {posts.map((item, index) => {
        const isEndOfRow = (index + 1) % NUM_COLUMNS === 0;

        return (
          <Pressable
            key={item.id}
            onPress={() => router.push(`/product/${item.id}`)}
            style={[
              styles.tile,
              {
                marginRight: isEndOfRow ? 0 : GRID_GAP,
                marginBottom: GRID_GAP,
              },
            ]}
          >
            <Image
              source={{ uri: item.imageUrl }}
              style={styles.tileImage}
              contentFit="cover"
              transition={150}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    backgroundColor: '#141414',
  },
  tileImage: {
    width: TILE_SIZE,
    height: TILE_SIZE,
  },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  emptyTitle: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '500',
    color: '#F5F5F5',
  },
  emptySubtitle: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
  },
});
