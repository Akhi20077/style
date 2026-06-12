import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildMoodboard,
  fetchDiscoverProducts,
  filterProducts,
  pickMoodboardProducts,
} from '../lib/products';
import { Moodboard, Product } from '../types/feed';

function buildBoardFromPool(pool: Product[], query: string): Moodboard {
  const filtered = filterProducts(pool, query);
  const source = filtered.length >= 4 ? filtered : pool;
  const picked = pickMoodboardProducts(source);
  return buildMoodboard(picked);
}

export function useMoodboard() {
  const [productPool, setProductPool] = useState<Product[]>([]);
  const [board, setBoard] = useState<Moodboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const hasLoaded = useRef(false);
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const products = await fetchDiscoverProducts();
      if (!products.length) {
        throw new Error(
          'No active products found. If products exist in Supabase, check Row Level Security policies allow reads on the products table.',
        );
      }
      setProductPool(products);
      setBoard(buildBoardFromPool(products, searchQueryRef.current));
      hasLoaded.current = true;
    } catch (err) {
      setBoard(null);
      setProductPool([]);
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (refreshing) return;

    setRefreshing(true);
    setError(null);

    const minDelay = new Promise((resolve) => setTimeout(resolve, 420));

    try {
      const [products] = await Promise.all([fetchDiscoverProducts(), minDelay]);
      if (!products.length) {
        throw new Error('No active products found.');
      }
      setProductPool(products);
      setBoard(buildBoardFromPool(products, searchQueryRef.current));
      hasLoaded.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
    } finally {
      setRefreshing(false);
    }
  }, [refreshing]);

  useEffect(() => {
    if (!productPool.length) return;
    setBoard(buildBoardFromPool(productPool, searchQuery));
  }, [searchQuery, productPool]);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoaded.current) {
        load();
      }
    }, [load]),
  );

  return {
    board,
    loading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    reload: load,
    refresh,
  };
}
