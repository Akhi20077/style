export interface ProductVariant {
  id: string;
  title: string;
  price: number;
  compareAtPrice: number | null;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  available: boolean;
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface Product {
  id: string;
  title: string;
  brand: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
  imageUrls: string[];
  sourceUrl: string | null;
  tags: string[];
  variants: ProductVariant[];
  options: ProductOption[];
}

export interface CollageSlot {
  top: number;
  left: number;
  width: number;
  height: number;
  rotate: number;
  zIndex: number;
}

export interface Moodboard {
  id: string;
  title: string;
  subtitle: string;
  products: Product[];
}
