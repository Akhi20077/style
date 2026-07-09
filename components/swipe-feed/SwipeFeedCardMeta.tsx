import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FitPostFeedItem } from '../../types/posts';

interface SwipeFeedCardMetaProps {
  post: FitPostFeedItem;
  onSavePress: () => void;
}

export function SwipeFeedCardMeta({ post, onSavePress }: SwipeFeedCardMetaProps) {
  const router = useRouter();

  return (
    <View style={styles.meta} pointerEvents="box-none">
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
          <Text style={styles.username}>@{post.author.username}</Text>
          {post.likeCount > 0 ? (
            <Text style={styles.likes}>
              {post.likeCount.toLocaleString()} {post.likeCount === 1 ? 'like' : 'likes'}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {post.caption ? (
        <Text style={styles.caption} numberOfLines={3}>
          {post.caption}
        </Text>
      ) : null}

      <Pressable onPress={onSavePress} style={styles.saveButton} hitSlop={8}>
        <Ionicons name="bookmark-outline" size={20} color="#F5F5F5" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  meta: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 10,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'flex-start',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1C1C1C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1C1C1C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  authorCopy: {
    gap: 2,
  },
  username: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F5F5F5',
    letterSpacing: -0.2,
  },
  likes: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(245,245,245,0.75)',
  },
  caption: {
    fontSize: 15,
    lineHeight: 21,
    color: 'rgba(245,245,245,0.92)',
    maxWidth: '88%',
  },
  saveButton: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(14,14,14,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
