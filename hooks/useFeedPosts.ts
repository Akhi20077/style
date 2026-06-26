import { useCallback, useEffect, useState } from 'react';
import { fetchPopularFeedPosts, togglePostLike } from '../lib/posts';
import { FitPostFeedItem } from '../types/posts';

export function useFeedPosts(viewerId: string | undefined) {
  const [posts, setPosts] = useState<FitPostFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchPopularFeedPosts(viewerId ?? null);
      setPosts(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load feed');
    }
  }, [viewerId]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const updatePost = useCallback((postId: string, patch: Partial<FitPostFeedItem>) => {
    setPosts((current) =>
      current.map((post) => (post.id === postId ? { ...post, ...patch } : post)),
    );
  }, []);

  const handleLike = useCallback(
    async (post: FitPostFeedItem) => {
      if (!viewerId) return;

      const optimistic = {
        likedByViewer: !post.likedByViewer,
        likeCount: post.likedByViewer ? post.likeCount - 1 : post.likeCount + 1,
      };
      updatePost(post.id, optimistic);

      try {
        const next = await togglePostLike(post.id, viewerId, post.likedByViewer);
        updatePost(post.id, next);
      } catch {
        updatePost(post.id, {
          likedByViewer: post.likedByViewer,
          likeCount: post.likeCount,
        });
      }
    },
    [updatePost, viewerId],
  );

  return {
    posts,
    loading,
    refreshing,
    error,
    refresh,
    handleLike,
  };
}
