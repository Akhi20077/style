import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { PostTagPopover } from '../posts/PostTagPopover';
import { formatPostTime } from '../../lib/formatPostTime';
import { FitPostFeedItem, PostTag } from '../../types/posts';

const SCREEN_WIDTH = Dimensions.get('window').width;
const IMAGE_HEIGHT = SCREEN_WIDTH;
const POPOVER_WIDTH = 220;
const POPOVER_HEIGHT = 210;

interface FeedPostCardProps {
  post: FitPostFeedItem;
  onLike: () => void;
  canLike: boolean;
}

export function FeedPostCard({ post, onLike, canLike }: FeedPostCardProps) {
  const router = useRouter();
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);

  const selectedTag = useMemo(
    () => post.tags.find((tag) => tag.id === selectedTagId) ?? null,
    [post.tags, selectedTagId],
  );

  const getTagPosition = (tag: PostTag, index: number) => {
    if (tag.positionX != null && tag.positionY != null) {
      return {
        x: tag.positionX * SCREEN_WIDTH,
        y: tag.positionY * IMAGE_HEIGHT,
      };
    }

    const count = post.tags.length || 1;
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

  const popoverIndex = post.tags.findIndex((tag) => tag.id === selectedTagId);
  const popoverPos =
    selectedTag && popoverIndex >= 0 ? getPopoverPosition(selectedTag, popoverIndex) : null;

  return (
    <View style={styles.card}>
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
          <View style={[styles.popoverWrap, { left: popoverPos.left, top: popoverPos.top }]}>
            <PostTagPopover tag={selectedTag} onClose={() => setSelectedTagId(null)} />
          </View>
        ) : null}
      </Pressable>

      <View style={styles.meta}>
        <View style={styles.actions}>
          <Pressable onPress={onLike} disabled={!canLike} style={styles.actionButton}>
            <Ionicons
              name={post.likedByViewer ? 'heart' : 'heart-outline'}
              size={26}
              color={post.likedByViewer ? '#F35B04' : '#F5F5F5'}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push(`/post/${post.id}` as Href)}
            style={styles.actionButton}
          >
            <Ionicons name="chatbubble-outline" size={24} color="#F5F5F5" />
          </Pressable>
        </View>

        {post.likeCount > 0 ? (
          <Text style={styles.likeCount}>
            {post.likeCount} {post.likeCount === 1 ? 'like' : 'likes'}
          </Text>
        ) : null}

        {post.caption ? (
          <Text style={styles.caption}>
            <Text style={styles.captionUser}>{post.author.username} </Text>
            {post.caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingBottom: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1C1C1C',
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1C1C1C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  authorCopy: {
    gap: 1,
  },
  username: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  time: {
    fontSize: 11,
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
    width: 18,
    height: 18,
    borderRadius: 9,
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
  meta: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 6,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionButton: {
    padding: 2,
  },
  likeCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  caption: {
    fontSize: 14,
    lineHeight: 20,
    color: '#F5F5F5',
  },
  captionUser: {
    fontWeight: '700',
  },
});
