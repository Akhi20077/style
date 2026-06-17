import { useCallback, useEffect, useState } from 'react';
import { searchProfiles } from '../lib/profiles';
import { followUser, getFollowingIds, unfollowUser } from '../lib/social';
import { PublicProfile } from '../types/social';

export function useUserSearch(query: string, currentUserId: string | undefined) {
  const [results, setResults] = useState<PublicProfile[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [followLoadingId, setFollowLoadingId] = useState<string | null>(null);

  const runSearch = useCallback(async (text: string) => {
    if (!currentUserId || !text.trim()) {
      setResults([]);
      setFollowingIds(new Set());
      return;
    }

    setLoading(true);
    try {
      const profiles = await searchProfiles(text, currentUserId);
      const ids = await getFollowingIds(
        currentUserId,
        profiles.map((profile) => profile.id),
      );
      setResults(profiles);
      setFollowingIds(ids);
    } catch {
      setResults([]);
      setFollowingIds(new Set());
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      runSearch(query);
    }, 300);

    return () => clearTimeout(timeout);
  }, [query, runSearch]);

  const toggleFollow = useCallback(
    async (profileId: string) => {
      if (!currentUserId) return;

      setFollowLoadingId(profileId);
      try {
        if (followingIds.has(profileId)) {
          await unfollowUser(currentUserId, profileId);
          setFollowingIds((current) => {
            const next = new Set(current);
            next.delete(profileId);
            return next;
          });
        } else {
          await followUser(currentUserId, profileId);
          setFollowingIds((current) => new Set(current).add(profileId));
        }
      } finally {
        setFollowLoadingId(null);
      }
    },
    [currentUserId, followingIds],
  );

  return {
    results,
    followingIds,
    loading,
    followLoadingId,
    toggleFollow,
  };
}
