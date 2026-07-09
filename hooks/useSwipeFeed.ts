import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useSaved } from '../contexts/SavedContext';
import { fetchFriendsFeedPosts, fetchPopularFeedPosts, togglePostLike } from '../lib/posts';
import { FitPostFeedItem } from '../types/posts';

export type SwipeFeedTab = 'friends' | 'forYou';

function triggerHaptic(style: 'light' | 'medium' | 'success') {
  if (Platform.OS === 'web') return;
  try {
    if (style === 'success') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    void Haptics.impactAsync(
      style === 'light' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium,
    );
  } catch {
    // Haptics unavailable on some simulators
  }
}

export function useSwipeFeed(viewerId: string | undefined) {
  const { isSaved, toggleSave } = useSaved();
  const [tab, setTab] = useState<SwipeFeedTab>('forYou');
  const [posts, setPosts] = useState<FitPostFeedItem[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentPost = posts[index] ?? null;
  const nextPost = posts[index + 1] ?? null;

  const load = useCallback(async () => {
    if (!viewerId && tab === 'friends') {
      setPosts([]);
      setIndex(0);
      setError(null);
      return;
    }

    try {
      const data =
        tab === 'friends' && viewerId
          ? await fetchFriendsFeedPosts(viewerId)
          : await fetchPopularFeedPosts(viewerId ?? null);
      setPosts(data);
      setIndex(0);
      setError(null);
    } catch (err) {
      setPosts([]);
      setIndex(0);
      setError(err instanceof Error ? err.message : 'Failed to load feed');
    }
  }, [tab, viewerId]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const updatePost = useCallback((postId: string, patch: Partial<FitPostFeedItem>) => {
    setPosts((current) =>
      current.map((post) => (post.id === postId ? { ...post, ...patch } : post)),
    );
  }, []);

  const advance = useCallback(() => {
    setIndex((current) => current + 1);
  }, []);

  const handleLike = useCallback(
    async (post: FitPostFeedItem) => {
      triggerHaptic('medium');

      if (!viewerId) {
        advance();
        return;
      }

      if (!post.likedByViewer) {
        const optimistic = {
          likedByViewer: true,
          likeCount: post.likeCount + 1,
        };
        updatePost(post.id, optimistic);

        try {
          const next = await togglePostLike(post.id, viewerId, false);
          updatePost(post.id, next);
        } catch {
          updatePost(post.id, {
            likedByViewer: post.likedByViewer,
            likeCount: post.likeCount,
          });
        }
      }

      advance();
    },
    [advance, updatePost, viewerId],
  );

  const handleSkip = useCallback(() => {
    triggerHaptic('light');
    advance();
  }, [advance]);

  const handleSaveOutfit = useCallback(
    async (post: FitPostFeedItem) => {
      triggerHaptic('success');

      for (const tag of post.tags) {
        if (tag.product && !isSaved(tag.product.id)) {
          await toggleSave(tag.product);
        }
      }

      advance();
    },
    [advance, isSaved, toggleSave],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    await load();
    setLoading(false);
  }, [load]);

  return {
    tab,
    setTab,
    posts,
    currentPost,
    nextPost,
    index,
    loading,
    error,
    reload,
    handleLike,
    handleSkip,
    handleSaveOutfit,
    updatePost,
  };
}
