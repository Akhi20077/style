import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { trackEvent } from '../lib/events';
import { fetchSavedProducts, saveProduct, unsaveProduct } from '../lib/savedItems';
import { Product } from '../types/feed';

interface SavedContextType {
  savedIds: Set<string>;
  savedProducts: Product[];
  isSaved: (productId: string) => boolean;
  toggleSave: (product: Product) => Promise<void>;
  loading: boolean;
  refreshSaved: () => Promise<void>;
}

const SavedContext = createContext<SavedContextType | undefined>(undefined);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSaved = useCallback(async () => {
    if (!user) {
      setSavedProducts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const products = await fetchSavedProducts(user.id);
      setSavedProducts(products);
    } catch {
      setSavedProducts([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const isSaved = useCallback(
    (productId: string) => savedProducts.some((p) => p.id === productId),
    [savedProducts],
  );

  const toggleSave = useCallback(
    async (product: Product) => {
      if (!user) return;

      const exists = savedProducts.some((p) => p.id === product.id);
      const previous = savedProducts;

      if (exists) {
        setSavedProducts((current) => current.filter((p) => p.id !== product.id));
        try {
          await unsaveProduct(user.id, product.id);
          void trackEvent('unsave', product.id);
        } catch {
          setSavedProducts(previous);
        }
      } else {
        setSavedProducts((current) => [...current, product]);
        try {
          await saveProduct(user.id, product.id);
          void trackEvent('save', product.id);
        } catch {
          setSavedProducts(previous);
        }
      }
    },
    [user, savedProducts],
  );

  return (
    <SavedContext.Provider
      value={{
        savedIds: new Set(savedProducts.map((p) => p.id)),
        savedProducts,
        isSaved,
        toggleSave,
        loading,
        refreshSaved: loadSaved,
      }}
    >
      {children}
    </SavedContext.Provider>
  );
}

export function useSaved() {
  const context = useContext(SavedContext);
  if (!context) {
    throw new Error('useSaved must be used within a SavedProvider');
  }
  return context;
}
