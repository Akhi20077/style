import { useCallback, useEffect, useState } from 'react';
import { fetchUserCollections } from '../lib/collections';
import { fetchSavedProducts } from '../lib/savedItems';
import { ensureCurrentUserProfile, fetchProfileStats } from '../lib/profiles';
import { Product } from '../types/feed';
import { CollectionSummary } from '../types/collections';
import { ProfileStats, PublicProfile } from '../types/profile';
import { useAuth } from '../contexts/AuthContext';

interface UseProfileDataResult {
  profile: PublicProfile | null;
  stats: ProfileStats;
  savedItems: Product[];
  collections: CollectionSummary[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const EMPTY_STATS: ProfileStats = {
  savedCount: 0,
  collectionsCount: 0,
};

/** Loads the signed-in user's profile, saved items and collections. */
export function useProfileData(): UseProfileDataResult {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats>(EMPTY_STATS);
  const [savedItems, setSavedItems] = useState<Product[]>([]);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const [profileData, statsData, savedData, collectionsData] = await Promise.all([
        ensureCurrentUserProfile(user),
        fetchProfileStats(user.id),
        fetchSavedProducts(user.id),
        fetchUserCollections(user.id),
      ]);

      setProfile(profileData);
      setStats(statsData);
      setSavedItems(savedData);
      setCollections(collectionsData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    }
  }, [user]);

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
    collections,
    loading,
    refreshing,
    error,
    refresh,
  };
}
