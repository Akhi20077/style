import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { useEvents } from '../contexts/EventsContext';
import { useSimilarSearch } from '../contexts/SimilarSearchContext';
import { showProductActionSheet } from '../lib/productActions';
import { Product } from '../types/feed';

export function useSavedProductActions() {
  const router = useRouter();
  const { trackEvent } = useEvents();
  const { requestSimilarSearch } = useSimilarSearch();

  const openSimilarSearch = useCallback(
    (product: Product) => {
      requestSimilarSearch(product);
      router.push('/(tabs)' as Href);
    },
    [requestSimilarSearch, router],
  );

  const showSavedProductActions = useCallback(
    (product: Product) => {
      showProductActionSheet({
        onSearchSimilar: () => openSimilarSearch(product),
        brandName: product.brand || undefined,
        onViewBrand: () => router.push(`/brand/${encodeURIComponent(product.brand)}` as Href),
        onNotInterested: () => {
          void trackEvent('hide', product.id);
        },
      });
    },
    [openSimilarSearch, router, trackEvent],
  );

  return { showSavedProductActions, openSimilarSearch };
}
