import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSaved } from '../contexts/SavedContext';
import { flushPendingEvents } from '../lib/events';
import { getOrCreateSessionId } from '../lib/session';
import { filterProducts } from '../lib/products';
import {
  buildPersonalizedMoodboard,
  fetchPersonalizedProducts,
} from '../lib/recommendations';
import { Moodboard, Product } from '../types/feed';

const BOARD_SIZE = 8;

function buildBoardFromPool(
  pool: Product[],
  scores: Map<string, number>,
  query: string,
  excludeIds: Set<string>,
): Moodboard | null {
  const filtered = filterProducts(pool, query);
  const source = filtered.length >= 4 ? filtered : pool;
  const sourceScores = new Map(
    source.map((p) => [p.id, scores.get(p.id) ?? 0]),
  );
  const board = buildPersonalizedMoodboard(source, sourceScores, BOARD_SIZE, excludeIds);
  return board.products.length ? board : null;
}

export function useMoodboard() {
  const { user } = useAuth();
  const { savedIds } = useSaved();
  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;
  const shownProductIdsRef = useRef<Set<string>>(new Set());
  const [productPool, setProductPool] = useState<Product[]>([]);
  const [productScores, setProductScores] = useState<Map<string, number>>(new Map());
  const [board, setBoard] = useState<Moodboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const hasLoaded = useRef(false);
  const searchQueryRef = useRef(searchQuery);
  const sessionIdRef = useRef<string | null>(null);
  searchQueryRef.current = searchQuery;

  const registerShownProducts = useCallback((products: Product[]) => {
    for (const product of products) {
      shownProductIdsRef.current.add(product.id);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    await flushPendingEvents();

    const sessionId = sessionIdRef.current ?? (await getOrCreateSessionId());
    sessionIdRef.current = sessionId;

    let { products, scores } = await fetchPersonalizedProducts(
      user?.id ?? null,
      sessionId,
      savedIdsRef.current,
      shownProductIdsRef.current,
    );

    if (!products.length && shownProductIdsRef.current.size > 0) {
      shownProductIdsRef.current.clear();
      ({ products, scores } = await fetchPersonalizedProducts(
        user?.id ?? null,
        sessionId,
        savedIdsRef.current,
        shownProductIdsRef.current,
      ));
    }

    if (!products.length) {
      throw new Error(
        'No new products available right now. Check back later or browse saved items.',
      );
    }

    setProductPool(products);
    setProductScores(scores);

    const nextBoard = buildBoardFromPool(
      products,
      scores,
      searchQueryRef.current,
      shownProductIdsRef.current,
    );

    if (!nextBoard && shownProductIdsRef.current.size > 0) {
      shownProductIdsRef.current.clear();
      const retryBoard = buildBoardFromPool(
        products,
        scores,
        searchQueryRef.current,
        shownProductIdsRef.current,
      );
      if (retryBoard) {
        setBoard(retryBoard);
        registerShownProducts(retryBoard.products);
        return;
      }
    }

    if (!nextBoard) {
      throw new Error('Could not build a fresh board from available products.');
    }

    setBoard(nextBoard);
    registerShownProducts(nextBoard.products);
  }, [user?.id, registerShownProducts]);

  const advanceBoard = useCallback(async () => {
    let nextFromPool = buildBoardFromPool(
      productPool,
      productScores,
      searchQueryRef.current,
      shownProductIdsRef.current,
    );

    if (!nextFromPool && productPool.length > 0 && shownProductIdsRef.current.size > 0) {
      shownProductIdsRef.current.clear();
      nextFromPool = buildBoardFromPool(
        productPool,
        productScores,
        searchQueryRef.current,
        shownProductIdsRef.current,
      );
    }

    if (nextFromPool) {
      setBoard(nextFromPool);
      registerShownProducts(nextFromPool.products);
      return;
    }

    try {
      await loadProducts();
    } catch {
      // Keep the current board visible if we can't fetch more right now.
    }
  }, [productPool, productScores, loadProducts, registerShownProducts]);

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
      await Promise.all([advanceBoard(), minDelay]);
      hasLoaded.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, advanceBoard]);

  useEffect(() => {
    if (!productPool.length || !searchQuery.trim()) return;
    const nextBoard = buildBoardFromPool(
      productPool,
      productScores,
      searchQuery,
      shownProductIdsRef.current,
    );
    if (nextBoard) {
      setBoard(nextBoard);
      registerShownProducts(nextBoard.products);
    }
  }, [searchQuery, productPool, productScores, registerShownProducts]);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoaded.current) {
        load();
        return;
      }

      void advanceBoard();
    }, [load, advanceBoard]),
  );

  useEffect(() => {
    if (hasLoaded.current) {
      shownProductIdsRef.current.clear();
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
    reload: load,
    refresh,
  };
}
