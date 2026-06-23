import { useCallback, useEffect, useState } from 'react';
import { fetchUserFitPosts } from '../lib/posts';
import { fetchUserCollections } from '../lib/collections';
import { fetchSavedProducts } from '../lib/savedItems';
import {
  ensureCurrentUserProfile,
  fetchProfileStats,
  fetchPublicProfile,
} from '../lib/profiles';
import { isFollowing } from '../lib/social';
import { Product } from '../types/feed';
import { CollectionSummary } from '../types/collections';
import { FitPostSummary } from '../types/posts';
import { ProfileStats, PublicProfile } from '../types/social';
import { useAuth } from '../contexts/AuthContext';

interface UseProfileDataResult {
  profile: PublicProfile | null;
  stats: ProfileStats;
  savedItems: Product[];
  fitPosts: FitPostSummary[];
  collections: CollectionSummary[];
  isFollowingUser: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const EMPTY_STATS: ProfileStats = {
  savedCount: 0,
  followersCount: 0,
  followingCount: 0,
};

export function useProfileData(userId: string | null, isOwnProfile: boolean): UseProfileDataResult {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats>(EMPTY_STATS);
  const [savedItems, setSavedItems] = useState<Product[]>([]);
  const [fitPosts, setFitPosts] = useState<FitPostSummary[]>([]);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const profileData = isOwnProfile && user
        ? await ensureCurrentUserProfile(user)
        : await fetchPublicProfile(userId);

      if (!profileData) {
        throw new Error('Profile not found.');
      }

      const [statsData, savedData, fitPostsData, collectionsData, followingState] = await Promise.all([
        fetchProfileStats(userId),
        fetchSavedProducts(userId),
        fetchUserFitPosts(userId),
        fetchUserCollections(userId),
        !isOwnProfile && user
          ? isFollowing(user.id, userId)
          : Promise.resolve(false),
      ]);

      setProfile(profileData);
      setStats(statsData);
      setSavedItems(savedData);
      setFitPosts(fitPostsData);
      setCollections(collectionsData);
      setIsFollowingUser(followingState);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    }
  }, [userId, isOwnProfile, user]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  return {
    profile,
    stats,
    savedItems,
    fitPosts,
    collections,
    isFollowingUser,
    loading,
    refreshing,
    error,
    refresh,
  };
}
