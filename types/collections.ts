import { Product } from './feed';

export interface CollectionSummary {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  itemCount: number;
  previewImages: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetail extends CollectionSummary {
  products: Product[];
}
