import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PostTagPopover } from '../../components/posts/PostTagPopover';
import { useAuth } from '../../contexts/AuthContext';
import { formatPostTime } from '../../lib/formatPostTime';
import { deleteFitPost, fetchFitPostDetail, togglePostLike } from '../../lib/posts';
import { FitPostDetail, PostTag } from '../../types/posts';

const SCREEN_WIDTH = Dimensions.get('window').width;
const IMAGE_HEIGHT = SCREEN_WIDTH * 1.25;
const POPOVER_WIDTH = 220;
const POPOVER_HEIGHT = 210;

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [post, setPost] = useState<FitPostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [likeLoading, setLikeLoading] = useState(false);

  const isOwnPost = Boolean(user && post && post.userId === user.id);
  const selectedTag = useMemo(
    () => post?.tags.find((tag) => tag.id === selectedTagId) ?? null,
    [post?.tags, selectedTagId],
  );

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const detail = await fetchFitPostDetail(id, user?.id ?? null);
      if (!detail) {
        setError('Post not found.');
        setPost(null);
        return;
      }
      setPost(detail);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load post');
    }
  }, [id, user?.id]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const handleLike = async () => {
    if (!user || !post || likeLoading) return;

    setLikeLoading(true);
    try {
      const next = await togglePostLike(post.id, user.id, post.likedByViewer);
      setPost((current) =>
        current
          ? { ...current, likeCount: next.likeCount, likedByViewer: next.likedByViewer }
          : current,
      );
    } catch {
      // Keep current state on failure.
    } finally {
      setLikeLoading(false);
    }
  };

  const getTagPosition = (tag: PostTag, index: number) => {
    if (tag.positionX != null && tag.positionY != null) {
      return {
        x: tag.positionX * SCREEN_WIDTH,
        y: tag.positionY * IMAGE_HEIGHT,
      };
    }

    const count = post?.tags.length ?? 1;
    const spacing = SCREEN_WIDTH / (count + 1);
    return {
      x: spacing * (index + 1),
      y: IMAGE_HEIGHT - 36,
    };
  };

  const getPopoverPosition = (tag: PostTag, index: number) => {
    const { x, y } = getTagPosition(tag, index);
    let left = x - POPOVER_WIDTH / 2;
    left = Math.max(12, Math.min(left, SCREEN_WIDTH - POPOVER_WIDTH - 12));

    let top = y - POPOVER_HEIGHT - 16;
    if (top < 12) top = y + 20;
    top = Math.min(top, IMAGE_HEIGHT - POPOVER_HEIGHT - 12);

    return { left, top };
  };

  const openMenu = () => {
    if (!post || !isOwnPost) return;

    const handleDelete = () => {
      Alert.alert('Delete post?', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteFitPost(post.id);
            router.back();
          },
        },
      ]);
    };

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Delete post', 'Cancel'], destructiveButtonIndex: 0, cancelButtonIndex: 1 },
        (index) => {
          if (index === 0) handleDelete();
        },
      );
      return;
    }

    Alert.alert('Post', undefined, [
      { text: 'Delete post', style: 'destructive', onPress: handleDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#7678ED" />
      </View>
    );
  }

  if (error || !post) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top, paddingHorizontal: 32 }]}>
        <Text style={styles.errorText}>{error ?? 'Post not found'}</Text>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const popoverIndex = post.tags.findIndex((tag) => tag.id === selectedTagId);
  const popoverPos =
    selectedTag && popoverIndex >= 0 ? getPopoverPosition(selectedTag, popoverIndex) : null;

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: '#0A0A0A' }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.topBarSide}>
            <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
          </Pressable>
          <Text style={styles.topBarTitle}>Post</Text>
          {isOwnPost ? (
            <Pressable onPress={openMenu} style={styles.topBarSide}>
              <Ionicons name="ellipsis-horizontal" size={22} color="#F5F5F5" />
            </Pressable>
          ) : (
            <View style={styles.topBarSide} />
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Pressable
          onPress={() => router.push(`/user/${post.author.id}` as Href)}
          style={styles.authorRow}
        >
          {post.author.avatarUrl ? (
            <Image source={{ uri: post.author.avatarUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarInitial}>
                {post.author.displayName[0]?.toUpperCase() ?? 'S'}
              </Text>
            </View>
          )}
          <View style={styles.authorCopy}>
            <Text style={styles.username}>{post.author.username}</Text>
            <Text style={styles.time}>{formatPostTime(post.createdAt)}</Text>
          </View>
        </Pressable>

        <Pressable style={styles.imageWrap} onPress={() => setSelectedTagId(null)}>
          <Image source={{ uri: post.imageUrl }} style={styles.image} contentFit="cover" />

          {post.tags.map((tag, index) => {
            const { x, y } = getTagPosition(tag, index);
            const isSelected = selectedTagId === tag.id;

            return (
              <Pressable
                key={tag.id}
                onPress={(event) => {
                  event.stopPropagation();
                  setSelectedTagId((current) => (current === tag.id ? null : tag.id));
                }}
                style={[
                  styles.marker,
                  isSelected && styles.markerSelected,
                  { left: x - 10, top: y - 10 },
                ]}
                hitSlop={8}
              />
            );
          })}

          {selectedTag && popoverPos ? (
            <View
              style={[styles.popoverWrap, { left: popoverPos.left, top: popoverPos.top }]}
              pointerEvents="box-none"
            >
              <PostTagPopover tag={selectedTag} onClose={() => setSelectedTagId(null)} />
            </View>
          ) : null}

          {post.tags.length > 0 && !selectedTagId ? (
            <View pointerEvents="none" style={styles.tagHint}>
              <Text style={styles.tagHintText}>Tap a tag to shop</Text>
            </View>
          ) : null}
        </Pressable>

        <View style={styles.metaSection}>
          <View style={styles.likeRow}>
            <Pressable
              onPress={() => void handleLike()}
              disabled={!user || likeLoading}
              style={styles.likeButton}
            >
              <Ionicons
                name={post.likedByViewer ? 'heart' : 'heart-outline'}
                size={26}
                color={post.likedByViewer ? '#F35B04' : '#F5F5F5'}
              />
            </Pressable>
            <Text style={styles.likeCount}>
              {post.likeCount} {post.likeCount === 1 ? 'like' : 'likes'}
            </Text>
          </View>

          {post.caption ? (
            <Text style={styles.caption}>
              <Text style={styles.captionUser}>{post.author.username} </Text>
              {post.caption}
            </Text>
          ) : null}

          <Text style={styles.timeBelow}>{formatPostTime(post.createdAt)}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0A0A0A' },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0A',
  },
  errorText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#F5F5F5',
  },
  backButton: {
    marginTop: 20,
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingHorizontal: 4,
  },
  topBarSide: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1C1C1C',
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1C1C1C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  authorCopy: {
    gap: 2,
  },
  username: {
    fontSize: 15,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  time: {
    fontSize: 12,
    color: '#6B6B6B',
  },
  imageWrap: {
    width: SCREEN_WIDTH,
    height: IMAGE_HEIGHT,
    backgroundColor: '#141414',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  marker: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#7678ED',
  },
  markerSelected: {
    backgroundColor: '#F7B801',
    transform: [{ scale: 1.15 }],
  },
  popoverWrap: {
    position: 'absolute',
    zIndex: 20,
  },
  tagHint: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tagHintText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  metaSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  likeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  likeButton: {
    padding: 2,
  },
  likeCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  caption: {
    fontSize: 15,
    lineHeight: 21,
    color: '#F5F5F5',
  },
  captionUser: {
    fontWeight: '700',
  },
  timeBelow: {
    fontSize: 12,
    color: '#6B6B6B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
