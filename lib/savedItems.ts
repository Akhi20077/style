import { supabase } from './supabase';
import { mapRowToProduct, normalizeProductRow } from './products';
import { Product } from '../types/feed';

export async function fetchSavedProducts(userId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('saved_items')
    .select(`
      product_id,
      products (
        id,
        title,
        price,
        compare_at_price,
        image_url,
        images,
        source_url,
        category,
        tags,
        variants,
        options,
        brands (name)
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => {
      const raw = row.products as Record<string, unknown> | Record<string, unknown>[] | null;
      const product = Array.isArray(raw) ? raw[0] : raw;
      if (!product) return null;
      const normalized = normalizeProductRow(product);
      if (!normalized.image_url && !normalized.images?.length) return null;
      return mapRowToProduct(normalized);
    })
    .filter((p): p is Product => p !== null);
}

export async function saveProduct(userId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_items')
    .insert({ user_id: userId, product_id: productId });

  if (error && error.code !== '23505') {
    throw new Error(error.message);
  }
}

export async function unsaveProduct(userId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_items')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);

  if (error) throw new Error(error.message);
}
