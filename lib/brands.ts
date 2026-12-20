import { mapRowToProduct, normalizeProductRow } from './products';
import { supabaseData } from './supabaseData';
import { Product } from '../types/feed';

const BRAND_PRODUCT_SELECT =
  'id, title, price, compare_at_price, image_url, images, source_url, category, tags, brands!inner(name), created_at';

/** Active products from one brand, newest first. */
export async function fetchBrandProducts(brandName: string, limit = 200): Promise<Product[]> {
  const { data, error } = await supabaseData
    .from('products')
    .select(BRAND_PRODUCT_SELECT)
    .eq('brands.name', brandName)
    .eq('is_active', true)
    .not('image_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => mapRowToProduct(normalizeProductRow(row)));
}
