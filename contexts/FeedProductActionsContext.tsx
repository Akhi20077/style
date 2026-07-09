import { createContext, useContext } from 'react';
import { Product } from '../types/feed';

interface FeedProductActions {
  onNotInterested: (product: Product) => void;
  onSearchSimilar: (product: Product) => void;
}

const FeedProductActionsContext = createContext<FeedProductActions | null>(null);

export function FeedProductActionsProvider({
  children,
  onNotInterested,
  onSearchSimilar,
}: FeedProductActions & { children: React.ReactNode }) {
  return (
    <FeedProductActionsContext.Provider value={{ onNotInterested, onSearchSimilar }}>
      {children}
    </FeedProductActionsContext.Provider>
  );
}

export function useFeedProductActions() {
  return useContext(FeedProductActionsContext);
}
