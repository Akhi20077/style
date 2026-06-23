import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { DraftPostTag } from '../../types/posts';

const GRID_GAP = 2;
const NUM_COLUMNS = 3;
const SCREEN_WIDTH = Dimensions.get('window').width;
const CELL_SIZE = (SCREEN_WIDTH - GRID_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface ProfilePostsGridProps {
  postImageUrls: { id: string; imageUrl: string }[];
  isOwnProfile: boolean;
  onPostPress: (postId: string) => void;
  onCreatePress?: () => void;
}

export function ProfilePostsGrid({
  postImageUrls,
  isOwnProfile,
  onPostPress,
  onCreatePress,
}: ProfilePostsGridProps) {
  if (!postImageUrls.length && !isOwnProfile) {
    return (
      <View style={styles.empty}>
        <Ionicons name="images-outline" size={48} color="#6B6B6B" />
        <Text style={styles.emptyTitle}>No posts yet</Text>
        <Text style={styles.emptySubtitle}>This user hasn&apos;t shared any fits.</Text>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {isOwnProfile && onCreatePress ? (
        <Pressable onPress={onCreatePress} style={styles.createCell}>
          <Ionicons name="add" size={32} color="#7678ED" />
          <Text style={styles.createLabel}>New post</Text>
        </Pressable>
      ) : null}

      {postImageUrls.map((post) => (
        <Pressable key={post.id} onPress={() => onPostPress(post.id)} style={styles.cell}>
          <Image source={{ uri: post.imageUrl }} style={styles.image} contentFit="cover" />
        </Pressable>
      ))}

      {isOwnProfile && postImageUrls.length === 0 ? (
        <View style={styles.emptyInline}>
          <Text style={styles.emptySubtitle}>
            Share your fit — one photo, tag every piece you&apos;re wearing.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

interface FitImageTagMarkersProps {
  imageUri: string;
  tags: DraftPostTag[];
  onImagePress?: (position: { x: number; y: number }) => void;
  height?: number;
}

export function FitImageTagMarkers({
  imageUri,
  tags,
  onImagePress,
  height = SCREEN_WIDTH * 1.2,
}: FitImageTagMarkersProps) {
  return (
    <Pressable
      onPress={(event) => {
        if (!onImagePress) return;
        const { locationX, locationY } = event.nativeEvent;
        onImagePress({
          x: locationX / SCREEN_WIDTH,
          y: locationY / height,
        });
      }}
      style={[styles.tagImageWrap, { height }]}
    >
      <Image source={{ uri: imageUri }} style={styles.tagImage} contentFit="cover" />
      {tags.map((tag) =>
        tag.positionX != null && tag.positionY != null ? (
          <View
            key={tag.id}
            pointerEvents="none"
            style={[
              styles.marker,
              {
                left: `${tag.positionX * 100}%`,
                top: `${tag.positionY * 100}%`,
              },
            ]}
          />
        ) : null,
      )}
      {onImagePress ? (
        <View pointerEvents="none" style={styles.tapHint}>
          <Text style={styles.tapHintText}>Tap to tag an item</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
    paddingTop: 2,
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    backgroundColor: '#1C1C1C',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  createCell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  createLabel: {
    fontSize: 11,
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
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
  tagImageWrap: {
    width: SCREEN_WIDTH,
    backgroundColor: '#141414',
    overflow: 'hidden',
  },
  tagImage: {
    width: '100%',
    height: '100%',
  },
  marker: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    marginTop: -9,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#7678ED',
  },
  tapHint: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tapHintText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F5F5F5',
  },
});
