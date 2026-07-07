import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSaved } from '../contexts/SavedContext';
import { useProductSearch } from './useProductSearch';
import { flushPendingEvents } from '../lib/events';
import { getOrCreateSessionId } from '../lib/session';
import {
  filterProductPool,
  hasActiveConstraints,
  mergeFacetsFromProducts,
  DEFAULT_FEED_FILTERS,
} from '../lib/filters';
import { fetchFilterFacets } from '../lib/filterFacets';
import {
  buildPersonalizedMoodboard,
  fetchPersonalizedProducts,
} from '../lib/recommendations';
import { Moodboard, Product } from '../types/feed';
import { FeedFilters, FilterFacets } from '../types/filters';

const BOARD_SIZE = 8;
const MIN_BOARD_SIZE = 8;

function countEligible(pool: Product[], excludeIds: Set<string>): number {
  return pool.filter((product) => !excludeIds.has(product.id)).length;
}

function requiredBoardSize(pool: Product[], excludeIds: Set<string>): number {
  return Math.min(BOARD_SIZE, countEligible(pool, excludeIds));
}

function buildBoardFromPool(
  pool: Product[],
  scores: Map<string, number>,
  query: string,
  filters: FeedFilters,
  excludeIds: Set<string>,
): Moodboard | null {
  const filtered = filterProductPool(pool, query, filters);
  const strict = hasActiveConstraints(query, filters);
  const required = requiredBoardSize(pool, excludeIds);

  const trySource = (source: Product[]): Moodboard | null => {
    if (!source.length) return null;
    const sourceScores = new Map(source.map((p) => [p.id, scores.get(p.id) ?? 0]));
    const board = buildPersonalizedMoodboard(source, sourceScores, BOARD_SIZE, excludeIds);
    if (board.products.length >= required) return board;
    if (board.products.length > 0 && required < MIN_BOARD_SIZE) return board;
    return null;
  };

  if (strict) {
    const strictBoard = trySource(filtered);
    if (strictBoard) return strictBoard;
    return null;
  }

  if (filtered.length >= MIN_BOARD_SIZE) {
    const filteredBoard = trySource(filtered);
    if (filteredBoard) return filteredBoard;
  }

  return trySource(pool);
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
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FEED_FILTERS);
  const [filterFacets, setFilterFacets] = useState<FilterFacets>({ brands: [], tags: [] });
  const hasLoaded = useRef(false);
  const refreshingRef = useRef(false);
  const debouncedSearchQueryRef = useRef(debouncedSearchQuery);
  const filtersRef = useRef(filters);
  const productPoolRef = useRef(productPool);
  const productScoresRef = useRef(productScores);
  const boardRef = useRef(board);
  const sessionIdRef = useRef<string | null>(null);
  debouncedSearchQueryRef.current = debouncedSearchQuery;
  filtersRef.current = filters;
  productPoolRef.current = productPool;
  productScoresRef.current = productScores;
  boardRef.current = board;

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const isSearchMode = debouncedSearchQuery.trim().length > 0;
  const {
    results: searchResults,
    scores: searchScores,
    loading: searchLoading,
    error: searchError,
  } = useProductSearch(debouncedSearchQuery, isSearchMode);

  const registerShownProducts = useCallback((products: Product[]) => {
    for (const product of products) {
      shownProductIdsRef.current.add(product.id);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    await flushPendingEvents();

    const sessionId = sessionIdRef.current ?? (await getOrCreateSessionId());
    sessionIdRef.current = sessionId;

    const { products, scores } = await fetchPersonalizedProducts(
      user?.id ?? null,
      sessionId,
      savedIdsRef.current,
      shownProductIdsRef.current,
    );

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
      debouncedSearchQueryRef.current,
      filtersRef.current,
      shownProductIdsRef.current,
    );

    if (!nextBoard) {
      throw new Error('Could not build a fresh board from available products.');
    }

    setBoard(nextBoard);
    registerShownProducts(nextBoard.products);
  }, [user?.id, registerShownProducts]);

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

  const refresh = useCallback(async (): Promise<boolean> => {
    if (refreshingRef.current) return false;

    refreshingRef.current = true;
    setRefreshing(true);
    setError(null);

    const minDelay = new Promise((resolve) => setTimeout(resolve, 420));
    const previousBoardIds = new Set(boardRef.current?.products.map((p) => p.id) ?? []);
    const excludeIds = new Set([...shownProductIdsRef.current, ...previousBoardIds]);

    const boardsDiffer = (next: Moodboard | null) => {
      if (!next || !boardRef.current) return Boolean(next);
      const nextIds = next.products.map((p) => p.id).join(',');
      const currentIds = boardRef.current.products.map((p) => p.id).join(',');
      return nextIds !== currentIds;
    };

    try {
      let nextBoard = buildBoardFromPool(
        productPoolRef.current,
        productScoresRef.current,
        debouncedSearchQueryRef.current,
        filtersRef.current,
        excludeIds,
      );

      if (nextBoard && boardsDiffer(nextBoard)) {
        setBoard(nextBoard);
        registerShownProducts(nextBoard.products);
        await minDelay;
        return true;
      }

      await Promise.all([loadProducts(), minDelay]);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
      return false;
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, [loadProducts, registerShownProducts]);

  useEffect(() => {
    if (!isSearchMode) return;

    if (searchLoading) return;

    if (searchError) {
      setBoard(null);
      setError(searchError);
      return;
    }

    if (!searchResults.length) {
      setBoard(null);
      setError(`No products found for "${debouncedSearchQuery.trim()}".`);
      return;
    }

    setError(null);
    setProductPool(searchResults);
    setProductScores(searchScores);

    const nextBoard = buildBoardFromPool(
      searchResults,
      searchScores,
      '',
      filters,
      new Set<string>(),
    );

    if (nextBoard) {
      setBoard(nextBoard);
      registerShownProducts(nextBoard.products);
    } else {
      setBoard(null);
      setError(`No products found for "${debouncedSearchQuery.trim()}".`);
    }
  }, [
    isSearchMode,
    searchLoading,
    searchResults,
    searchScores,
    searchError,
    debouncedSearchQuery,
    filters,
    registerShownProducts,
  ]);

  useEffect(() => {
    if (isSearchMode) return;
    if (!productPoolRef.current.length) return;
    const nextBoard = buildBoardFromPool(
      productPoolRef.current,
      productScoresRef.current,
      debouncedSearchQuery,
      filters,
      shownProductIdsRef.current,
    );
    if (nextBoard) {
      setBoard(nextBoard);
      registerShownProducts(nextBoard.products);
    } else if (hasActiveConstraints(debouncedSearchQuery, filters)) {
      const retryBoard = buildBoardFromPool(
        productPoolRef.current,
        productScoresRef.current,
        debouncedSearchQuery,
        filters,
        shownProductIdsRef.current,
      );
      if (retryBoard) {
        setBoard(retryBoard);
        registerShownProducts(retryBoard.products);
      }
    }
  }, [debouncedSearchQuery, filters, registerShownProducts, isSearchMode]);

  const wasSearchModeRef = useRef(false);
  useEffect(() => {
    if (wasSearchModeRef.current && !isSearchMode && hasLoaded.current) {
      setError(null);
      load();
    }
    wasSearchModeRef.current = isSearchMode;
  }, [isSearchMode, load]);

  useEffect(() => {
    let cancelled = false;

    fetchFilterFacets()
      .then((facets) => {
        if (!cancelled) setFilterFacets(facets);
      })
      .catch(() => {
        if (!cancelled) setFilterFacets({ brands: [], tags: [] });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!productPool.length) return;
    setFilterFacets((current) => mergeFacetsFromProducts(current, productPool));
  }, [productPool]);

  useFocusEffect(
    useCallback(() => {
      if (!hasLoaded.current) {
        load();
      }
    }, [load]),
  );

  useEffect(() => {
    if (hasLoaded.current) {
      shownProductIdsRef.current.clear();
      load();
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    board,
    loading: loading || (isSearchMode && searchLoading),
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    filterFacets,
    searchResults,
    searchLoading,
    searchError,
    reload: load,
    refresh,
  };
}
