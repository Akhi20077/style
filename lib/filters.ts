import { Product } from '../types/feed';
import { FeedFilters, PricePreset } from '../types/filters';
import { filterProducts } from './products';

export const DEFAULT_FEED_FILTERS: FeedFilters = {
  brands: [],
  tags: [],
  priceMin: null,
  priceMax: null,
  onSaleOnly: false,
};

export const PRICE_PRESETS: PricePreset[] = [
  { id: 'any', label: 'Any price', min: null, max: null },
  { id: 'under-75', label: 'Under $75', min: null, max: 75 },
  { id: '75-150', label: '$75 – $150', min: 75, max: 150 },
  { id: '150-300', label: '$150 – $300', min: 150, max: 300 },
  { id: '300-plus', label: '$300+', min: 300, max: null },
];

export const SEARCH_SUGGESTION_LIMIT = 6;

export function isSearchActive(query: string): boolean {
  return query.trim().length > 0;
}

export function hasActiveConstraints(query: string, filters: FeedFilters): boolean {
  return isSearchActive(query) || countActiveFilters(filters) > 0;
}

export function searchFacetMatches(
  items: string[],
  query: string,
  exclude: string[] = [],
  limit = SEARCH_SUGGESTION_LIMIT,
): string[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const excluded = new Set(exclude.map((item) => item.toLowerCase()));

  return items
    .filter((item) => {
      if (excluded.has(item.toLowerCase())) return false;
      return item.toLowerCase().includes(normalized);
    })
    .slice(0, limit);
}

export function countActiveFilters(filters: FeedFilters): number {
  let count = 0;
  if (filters.brands.length) count += 1;
  if (filters.tags.length) count += 1;
  if (filters.priceMin != null || filters.priceMax != null) count += 1;
  if (filters.onSaleOnly) count += 1;
  return count;
}

export function isDefaultFilters(filters: FeedFilters): boolean {
  return countActiveFilters(filters) === 0;
}

export function matchesPricePreset(filters: FeedFilters, preset: PricePreset): boolean {
  return filters.priceMin === preset.min && filters.priceMax === preset.max;
}

export function applyFeedFilters(products: Product[], filters: FeedFilters): Product[] {
  return products.filter((product) => {
    if (filters.brands.length > 0 && !filters.brands.includes(product.brand)) {
      return false;
    }

    if (filters.tags.length > 0) {
      const productTags = product.tags.map((tag) => tag.toLowerCase());
      const hasTag = filters.tags.some((tag) => productTags.includes(tag.toLowerCase()));
      if (!hasTag) return false;
    }

    if (filters.priceMin != null && product.price < filters.priceMin) return false;
    if (filters.priceMax != null && product.price > filters.priceMax) return false;

    if (filters.onSaleOnly) {
      if (product.compareAtPrice == null || product.compareAtPrice <= product.price) {
        return false;
      }
    }

    return true;
  });
}

export function filterProductPool(
  products: Product[],
  query: string,
  filters: FeedFilters,
): Product[] {
  const byQuery = filterProducts(products, query);
  return applyFeedFilters(byQuery, filters);
}

export function mergeFacetsFromProducts(
  facets: { brands: string[]; tags: string[] },
  products: Product[],
): { brands: string[]; tags: string[] } {
  const brandSet = new Set(facets.brands);
  const tagSet = new Set(facets.tags);

  for (const product of products) {
    brandSet.add(product.brand);
    for (const tag of product.tags) {
      tagSet.add(tag);
    }
  }

  return {
    brands: [...brandSet].sort((a, b) => a.localeCompare(b)),
    tags: [...tagSet].sort((a, b) => a.localeCompare(b)),
  };
}
