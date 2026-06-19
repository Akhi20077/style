export interface DbProductImage {
  src: string;
  position?: number;
}

export interface DbProductVariant {
  id: string | number;
  title: string;
  price: number;
  compare_at_price: number | null;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  available: boolean;
}

export interface DbProductOption {
  name: string;
  values: string[];
}

export interface DbProductRow {
  id: string;
  title: string;
  price: number;
  compare_at_price?: number | null;
  image_url: string;
  images?: DbProductImage[] | null;
  source_url: string | null;
  category: string | null;
  tags: string[] | null;
  brands: { name: string } | null;
  variants?: DbProductVariant[] | null;
  options?: DbProductOption[] | null;
}

export interface DbProduct {
  id: string;
  brand_id: string;
  external_product_id: string;
  source_type: string;
  source_url: string;
  title: string;
  description: string | null;
  category: string | null;
  price: number;
  currency: string;
  image_url: string;
  is_active: boolean;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface DbBrand {
  id: string;
  name: string;
}

export interface DbSavedItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
}
