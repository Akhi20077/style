import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getOrCreateSessionId } from '../lib/session';
import { filterProducts } from '../lib/products';
import { trackFeedExposure } from '../lib/experiments';
import {
  buildPersonalizedMoodboard,
  fetchPersonalizedProducts,
} from '../lib/recommendations';
import { FeedExperimentBucket } from '../types/recommendations';
import { Moodboard, Product } from '../types/feed';

function buildBoardFromPool(
  pool: Product[],
  scores: Map<string, number>,
  query: string,
): Moodboard {
  const filtered = filterProducts(pool, query);
  const source = filtered.length >= 4 ? filtered : pool;
  const sourceScores = new Map(
    source.map((p) => [p.id, scores.get(p.id) ?? 0]),
  );
  return buildPersonalizedMoodboard(source, sourceScores);
}

export function useMoodboard() {
  const { user } = useAuth();
  const [productPool, setProductPool] = useState<Product[]>([]);
  const [productScores, setProductScores] = useState<Map<string, number>>(new Map());
  const [feedBucket, setFeedBucket] = useState<FeedExperimentBucket>('personalized');
  const [board, setBoard] = useState<Moodboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const hasLoaded = useRef(false);
  const searchQueryRef = useRef(searchQuery);
  const sessionIdRef = useRef<string | null>(null);
  searchQueryRef.current = searchQuery;

  const loadProducts = useCallback(async () => {
    const sessionId = sessionIdRef.current ?? (await getOrCreateSessionId());
    sessionIdRef.current = sessionId;

    const { products, feedBucket: bucket, scores } = await fetchPersonalizedProducts(
      user?.id ?? null,
      sessionId,
    );

    if (!products.length) {
      throw new Error(
        'No active products found. If products exist in Supabase, check Row Level Security policies allow reads on the products table.',
      );
    }

    setProductPool(products);
    setProductScores(scores);
    setFeedBucket(bucket);
    const nextBoard = buildBoardFromPool(products, scores, searchQueryRef.current);
    setBoard(nextBoard);
    void trackFeedExposure(
      user?.id ?? null,
      nextBoard.products.map((p) => p.id),
      bucket,
    );
  }, [user?.id]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      await loadProducts();
      hasLoaded.current = true;
    } catch (err) {
      setBoard(null);
      setProductPool([]);
      setProductScores(new Map());
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [loadProducts]);

  const refresh = useCallback(async () => {
    if (refreshing) return;

    setRefreshing(true);
    setError(null);

    const minDelay = new Promise((resolve) => setTimeout(resolve, 420));

    try {
      await Promise.all([loadProducts(), minDelay]);
      hasLoaded.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, loadProducts]);

  useEffect(() => {
    if (!productPool.length) return;
    setBoard(buildBoardFromPool(productPool, productScores, searchQuery));
  }, [searchQuery, productPool, productScores]);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoaded.current) {
        load();
      }
    }, [load]),
  );

  useEffect(() => {
    if (hasLoaded.current) {
      load();
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    board,
    loading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    feedBucket,
    reload: load,
    refresh,
  };
}
