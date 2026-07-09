import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Product } from '../types/feed';

interface SimilarSearchContextType {
  pendingProduct: Product | null;
  requestSimilarSearch: (product: Product) => void;
  clearPending: () => void;
}

const SimilarSearchContext = createContext<SimilarSearchContextType | undefined>(undefined);

export function SimilarSearchProvider({ children }: { children: React.ReactNode }) {
  const [pendingProduct, setPendingProduct] = useState<Product | null>(null);

  const requestSimilarSearch = useCallback((product: Product) => {
    setPendingProduct(product);
  }, []);

  const clearPending = useCallback(() => {
    setPendingProduct(null);
  }, []);

  const value = useMemo(
    () => ({
      pendingProduct,
      requestSimilarSearch,
      clearPending,
    }),
    [pendingProduct, requestSimilarSearch, clearPending],
  );

  return (
    <SimilarSearchContext.Provider value={value}>{children}</SimilarSearchContext.Provider>
  );
}

export function useSimilarSearch() {
  const context = useContext(SimilarSearchContext);
  if (!context) {
    throw new Error('useSimilarSearch must be used within a SimilarSearchProvider');
  }
  return context;
}
