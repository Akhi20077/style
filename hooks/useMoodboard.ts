import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSaved } from '../contexts/SavedContext';
import { useSimilarSearch } from '../contexts/SimilarSearchContext';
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
import { searchSimilarProducts } from '../lib/productSearch';
import { FEED_IMAGE_WIDTH, sizedImageUrl } from '../lib/imageUrl';
import { Moodboard, Product } from '../types/feed';
import { FeedFilters, FilterFacets } from '../types/filters';

const BOARD_SIZE = 8;
const MIN_BOARD_SIZE = 8;
const SEARCH_DEBOUNCE_MS = 650;
const MIN_SEARCH_LENGTH = 3;
// Start fetching the next pool in the background when fewer unseen products
// than this remain, so a swipe rarely has to wait for the network.
const PREFETCH_WHEN_REMAINING = BOARD_SIZE * 2;

interface ProductPoolResult {
  products: Product[];
  scores: Map<string, number>;
}

function buildSearchBoard(pool: Product[], scores: Map<string, number>): Moodboard | null {
  if (!pool.length) return null;

  const picked = [...pool]
    .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0))
    .slice(0, BOARD_SIZE);

  if (!picked.length) return null;

  const brands = [...new Set(picked.map((p) => p.brand))];
  const brandLabel =
    brands.length >= 3
      ? `${brands.slice(0, 2).join(' · ')} +${brands.length - 2}`
      : brands.join(' · ') || 'Search';

  return {
    id: `board-search-${Date.now()}`,
    title: brandLabel,
    subtitle: '',
    products: picked,
  };
}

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
  const { pendingProduct, clearPending } = useSimilarSearch();
  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;
  const shownProductIdsRef = useRef<Set<string>>(new Set());
  // Set after "not interested": the loaded pool was ranked before the hide, so
  // the next refresh uses a new one that applies the hide penalty.
  const poolStaleRef = useRef(false);
  // Background fetch of the next pool. Bumping the generation discards a fetch
  // that started before something it should know about (a hide, a new user).
  const poolGenerationRef = useRef(0);
  const prefetchRef = useRef<{
    generation: number;
    promise: Promise<ProductPoolResult | null>;
  } | null>(null);
  const [productPool, setProductPool] = useState<Product[]>([]);
  const [productScores, setProductScores] = useState<Map<string, number>>(new Map());
  const [board, setBoard] = useState<Moodboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [similarProduct, setSimilarProduct] = useState<Product | null>(null);
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarError, setSimilarError] = useState<string | null>(null);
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
  const feedSnapshotRef = useRef<{
    pool: Product[];
    scores: Map<string, number>;
    board: Moodboard;
  } | null>(null);
  debouncedSearchQueryRef.current = debouncedSearchQuery;
  filtersRef.current = filters;
  productPoolRef.current = productPool;
  productScoresRef.current = productScores;
  boardRef.current = board;

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const trimmedSearch = debouncedSearchQuery.trim();
  const isTextSearchMode = trimmedSearch.length >= MIN_SEARCH_LENGTH;
  const isSimilarMode = similarProduct !== null;
  const isSearchMode = isTextSearchMode || isSimilarMode;
  const {
    results: searchResults,
    scores: searchScores,
    loading: searchLoading,
    error: searchError,
  } = useProductSearch(debouncedSearchQuery, isTextSearchMode);

  const registerShownProducts = useCallback((products: Product[]) => {
    for (const product of products) {
      shownProductIdsRef.current.add(product.id);
    }
  }, []);

  const clearDiscoveryMode = useCallback(() => {
    setSimilarProduct(null);
    setSimilarError(null);
    setSearchQuery('');
  }, []);

  const startSimilarSearch = useCallback((product: Product) => {
    setError(null);
    setSimilarError(null);
    setSearchQuery('');
    setSimilarProduct(product);
  }, []);

  const discardPrefetch = useCallback(() => {
    poolGenerationRef.current += 1;
    prefetchRef.current = null;
  }, []);

  const fetchPool = useCallback(async (): Promise<ProductPoolResult> => {
    await flushPendingEvents();

    const sessionId = sessionIdRef.current ?? (await getOrCreateSessionId());
    sessionIdRef.current = sessionId;

    const result = await fetchPersonalizedProducts(
      user?.id ?? null,
      sessionId,
      savedIdsRef.current,
      shownProductIdsRef.current,
    );

    if (!result.products.length) {
      throw new Error(
        'No new products available right now. Check back later or browse saved items.',
      );
    }

    return result;
  }, [user?.id]);

  /** Download the images of the board that would come next, before it is shown. */
  const prefetchNextBoardImages = useCallback(
    (pool: Product[], scores: Map<string, number>, excludeIds: Set<string>) => {
      const next = buildBoardFromPool(
        pool,
        scores,
        debouncedSearchQueryRef.current,
        filtersRef.current,
        excludeIds,
      );
      if (!next) return;
      Image.prefetch(
        next.products.map((product) => sizedImageUrl(product.imageUrl, FEED_IMAGE_WIDTH)),
      ).catch(() => undefined);
    },
    [],
  );

  const startPoolPrefetch = useCallback((): Promise<ProductPoolResult | null> => {
    const generation = poolGenerationRef.current;
    const existing = prefetchRef.current;
    if (existing && existing.generation === generation) return existing.promise;

    const promise = fetchPool()
      .then((result) => {
        if (generation === poolGenerationRef.current) {
          prefetchNextBoardImages(result.products, result.scores, shownProductIdsRef.current);
        }
        return result;
      })
      .catch(() => null);

    prefetchRef.current = { generation, promise };
    return promise;
  }, [fetchPool, prefetchNextBoardImages]);

  /** The prefetched pool if it is still valid, otherwise a fresh fetch. */
  const takeNextPool = useCallback(async (): Promise<ProductPoolResult> => {
    const pending =
      prefetchRef.current?.generation === poolGenerationRef.current
        ? prefetchRef.current.promise
        : null;
    prefetchRef.current = null;
    const prefetched = pending ? await pending : null;
    // A failed prefetch resolves to null: retry directly so the error surfaces.
    return prefetched ?? fetchPool();
  }, [fetchPool]);

  const applyPool = useCallback(
    ({ products, scores }: ProductPoolResult) => {
      poolStaleRef.current = false;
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
    },
    [registerShownProducts],
  );

  const loadProducts = useCallback(async () => {
    discardPrefetch();
    applyPool(await fetchPool());
  }, [discardPrefetch, applyPool, fetchPool]);

  const hideProduct = useCallback(
    (productId: string, hideRecorded?: Promise<unknown>) => {
      poolStaleRef.current = true;
      // Refetch once the hide event is queued, so the request that flushes
      // events ahead of the feed call includes it.
      discardPrefetch();
      void Promise.resolve(hideRecorded)
        .catch(() => undefined)
        .then(() => startPoolPrefetch());
      setBoard((prev) => {
        if (!prev) return prev;

        const remaining = prev.products.filter((product) => product.id !== productId);
        if (remaining.length === prev.products.length) return prev;

        if (remaining.length >= MIN_BOARD_SIZE - 1) {
          return { ...prev, products: remaining };
        }

        const exclude = new Set([
          ...remaining.map((product) => product.id),
          productId,
          ...shownProductIdsRef.current,
        ]);
        const replacement = productPoolRef.current.find((product) => !exclude.has(product.id));
        if (replacement) {
          registerShownProducts([replacement]);
          return { ...prev, products: [...remaining, replacement] };
        }

        return remaining.length > 0 ? { ...prev, products: remaining } : prev;
      });
    },
    [registerShownProducts, discardPrefetch, startPoolPrefetch],
  );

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
      const nextBoard = poolStaleRef.current
        ? null
        : buildBoardFromPool(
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

      const [nextPool] = await Promise.all([takeNextPool(), minDelay]);
      applyPool(nextPool);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh products');
      return false;
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }, [takeNextPool, applyPool, registerShownProducts]);

  // After each new board in the feed: download the next board's images, and
  // start fetching the next pool when this one is running low.
  useEffect(() => {
    if (isSearchMode || !board || !productPool.length) return;

    const shown = shownProductIdsRef.current;
    prefetchNextBoardImages(productPool, productScores, shown);

    const remaining = productPool.filter((product) => !shown.has(product.id)).length;
    if (remaining < PREFETCH_WHEN_REMAINING) {
      void startPoolPrefetch();
    }
  }, [board, productPool, productScores, isSearchMode, prefetchNextBoardImages, startPoolPrefetch]);

  useEffect(() => {
    if (!isTextSearchMode) return;
    if (searchLoading) return;

    if (searchError || !searchResults.length) {
      return;
    }

    setError(null);
    setProductPool(searchResults);
    setProductScores(searchScores);

    const nextBoard = buildSearchBoard(searchResults, searchScores);
    if (nextBoard) {
      setBoard(nextBoard);
      registerShownProducts(nextBoard.products);
    }
  }, [
    isTextSearchMode,
    searchLoading,
    searchResults,
    searchScores,
    searchError,
    registerShownProducts,
  ]);

  useEffect(() => {
    if (!similarProduct) return;

    const controller = new AbortController();
    let cancelled = false;

    setSimilarLoading(true);
    setSimilarError(null);

    searchSimilarProducts(similarProduct.id, 40, controller.signal)
      .then((result) => {
        if (cancelled) return;

        if (!result.products.length) {
          setSimilarError('No similar products found for this item yet.');
          return;
        }

        setError(null);
        setProductPool(result.products);
        setProductScores(result.scores);

        const nextBoard = buildSearchBoard(result.products, result.scores);
        if (nextBoard) {
          setBoard(nextBoard);
          registerShownProducts(nextBoard.products);
        }
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) return;
        setSimilarError(err instanceof Error ? err.message : 'Similar search failed');
      })
      .finally(() => {
        if (!cancelled) setSimilarLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [similarProduct, registerShownProducts]);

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
    const wasSearchMode = wasSearchModeRef.current;

    if (isSearchMode && !wasSearchMode && boardRef.current && productPoolRef.current.length) {
      feedSnapshotRef.current = {
        pool: productPoolRef.current,
        scores: new Map(productScoresRef.current),
        board: boardRef.current,
      };
    }

    if (wasSearchMode && !isSearchMode) {
      setError(null);
      setSimilarError(null);
      const snapshot = feedSnapshotRef.current;
      if (snapshot) {
        setProductPool(snapshot.pool);
        setProductScores(snapshot.scores);
        setBoard(snapshot.board);
      } else if (hasLoaded.current) {
        load();
      }
    }

    wasSearchModeRef.current = isSearchMode;
  }, [isSearchMode, load]);

  useEffect(() => {
    if (!pendingProduct) return;
    startSimilarSearch(pendingProduct);
    clearPending();
  }, [pendingProduct, startSimilarSearch, clearPending]);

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

  const handleSearchChange = useCallback((text: string) => {
    if (similarProduct) {
      setSimilarProduct(null);
      setSimilarError(null);
    }
    setSearchQuery(text);
  }, [similarProduct]);

  return {
    board,
    loading: loading && !board,
    searchLoading: (isTextSearchMode && searchLoading) || (isSimilarMode && similarLoading),
    refreshing,
    error,
    searchQuery,
    setSearchQuery: handleSearchChange,
    filters,
    setFilters,
    filterFacets,
    searchResults,
    searchError: isSimilarMode ? similarError : searchError,
    isSearchMode,
    isSimilarMode,
    similarProduct,
    startSimilarSearch,
    clearDiscoveryMode,
    hideProduct,
    reload: load,
    refresh,
  };
}
