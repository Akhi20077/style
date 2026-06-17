export interface Product {
  id: string;
  title: string;
  brand: string;
  price: number;
  imageUrl: string;
  sourceUrl: string | null;
  tags: string[];
  description?: string | null;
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
