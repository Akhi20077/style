import { useEffect, useState } from 'react';
import { searchProducts } from '../lib/productSearch';
import { Product } from '../types/feed';

export function useProductSearch(query: string, enabled = true) {
  const [results, setResults] = useState<Product[]>([]);
  const [scores, setScores] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!enabled || !trimmed) {
      setResults([]);
      setScores(new Map());
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    searchProducts(trimmed, 40)
      .then((result) => {
        if (cancelled) return;
        setResults(result.products);
        setScores(result.scores);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setResults([]);
        setScores(new Map());
        setError(err instanceof Error ? err.message : 'Search failed');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, enabled]);

  return { results, scores, loading, error };
}
