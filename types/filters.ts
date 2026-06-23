export interface FeedFilters {
  brands: string[];
  tags: string[];
  priceMin: number | null;
  priceMax: number | null;
  onSaleOnly: boolean;
}

export interface FilterFacets {
  brands: string[];
  tags: string[];
}

export interface PricePreset {
  id: string;
  label: string;
  min: number | null;
  max: number | null;
}
