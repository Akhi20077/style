import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useFeedPosts } from '../../hooks/useFeedPosts';
import { FeedPostCard } from './FeedPostCard';
import { PostsFeedTopBar } from './PostsFeedTopBar';

const TAB_BAR_OFFSET = Platform.OS === 'ios' ? 100 : 88;

export function PostsFeed() {
  const router = useRouter();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const { posts, loading, refreshing, error, refresh, handleLike } = useFeedPosts(user?.id);

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return posts;

    return posts.filter((post) => {
      const caption = post.caption?.toLowerCase() ?? '';
      const username = post.author.username.toLowerCase();
      const displayName = post.author.displayName.toLowerCase();
      return (
        caption.includes(query) || username.includes(query) || displayName.includes(query)
      );
    });
  }, [posts, searchQuery]);

  if (loading && posts.length === 0) {
    return (
      <View style={styles.screen}>
        <PostsFeedTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onUserPress={(userId) => router.push(`/user/${userId}` as Href)}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#7678ED" />
        </View>
      </View>
    );
  }

  if (error && posts.length === 0) {
    return (
      <View style={styles.screen}>
        <PostsFeedTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onUserPress={(userId) => router.push(`/user/${userId}` as Href)}
        />
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void refresh()} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <PostsFeedTopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onUserPress={(userId) => router.push(`/user/${userId}` as Href)}
      />

      <FlatList
        data={filteredPosts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FeedPostCard
            post={item}
            canLike={Boolean(user)}
            onLike={() => void handleLike(item)}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor="#7678ED"
          />
        }
        contentContainerStyle={{ paddingBottom: TAB_BAR_OFFSET }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {searchQuery.trim() ? 'No posts match your search' : 'No posts yet'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery.trim()
                ? 'Try a different name or caption.'
                : 'Be the first to share a fit.'}
            </Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  errorText: {
    textAlign: 'center',
    fontSize: 15,
    color: '#F5F5F5',
  },
  retryButton: {
    borderRadius: 8,
    backgroundColor: '#7678ED',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 64,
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
    color: '#6B6B6B',
    textAlign: 'center',
  },
});
