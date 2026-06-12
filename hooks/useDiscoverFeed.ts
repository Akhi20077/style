import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { fetchDiscoverProducts } from '../lib/products';
import { Product } from '../types/feed';

export function useDiscoverFeed() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const hasLoaded = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const next = await fetchDiscoverProducts();
      setProducts(next);
      hasLoaded.current = true;
    } catch (err) {
      setProducts([]);
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (refreshing) return;

    setRefreshing(true);
    setError(null);

    try {
      const next = await fetchDiscoverProducts();
      setProducts(next);
      hasLoaded.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
    } finally {
      setRefreshing(false);
    }
  }, [refreshing]);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoaded.current) {
        load();
      }
    }, [load]),
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return products;

    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.tags.some((tag) => tag.toLowerCase().includes(query)),
    );
  }, [products, searchQuery]);

  return {
    products: filteredProducts,
    loading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    reload: load,
    refresh,
  };
}
