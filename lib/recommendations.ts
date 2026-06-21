import { supabaseData, isSupabaseConfigured } from './supabaseData';
import { supabase } from './supabase';
import { mapRowToProduct, normalizeProductRow } from './products';
import { Product, Moodboard } from '../types/feed';
import { RankedProductRef } from '../types/recommendations';
import { pickMoodboardProductsClustered } from './moodboardCluster';

const DISCOVER_PRODUCT_LIMIT = 60;
const PRODUCT_SELECT =
  'id, title, price, compare_at_price, image_url, images, source_url, category, tags, variants, options, brands(name), created_at';

function hasValidImageUrl(row: Record<string, unknown>): boolean {
  const url = row.image_url;
  if (typeof url === 'string' && url.trim().length > 0) return true;
  const images = row.images;
  if (!Array.isArray(images)) return false;
  return images.some(
    (image) =>
      image &&
      typeof image === 'object' &&
      'src' in image &&
      typeof image.src === 'string' &&
      image.src.trim().length > 0,
  );
}

async function fetchSavedProductIds(userId: string | null): Promise<Set<string>> {
  if (!userId || !isSupabaseConfigured) return new Set();

  const { data, error } = await supabase
    .from('saved_items')
    .select('product_id')
    .eq('user_id', userId);

  if (error) return new Set();

  return new Set((data ?? []).map((row) => row.product_id));
}

async function fetchProductsByIds(ids: string[]): Promise<Product[]> {
  if (!ids.length) return [];

  const { data, error } = await supabaseData
    .from('products')
    .select(PRODUCT_SELECT)
    .in('id', ids)
    .eq('is_active', true);

  if (error) throw new Error(error.message);

  const byId = new Map<string, Product>();
  for (const row of (data ?? []).filter(hasValidImageUrl)) {
    const product = mapRowToProduct(normalizeProductRow(row));
    byId.set(product.id, product);
  }

  return ids.map((id) => byId.get(id)).filter((p): p is Product => p != null);
}

function excludeSavedProducts(
  ids: string[],
  scores: Map<string, number>,
  savedIds: Set<string>,
): { ids: string[]; scores: Map<string, number> } {
  if (!savedIds.size) return { ids, scores };

  const filteredIds = ids.filter((id) => !savedIds.has(id));
  const filteredScores = new Map<string, number>();
  for (const id of filteredIds) {
    const score = scores.get(id);
    if (score != null) filteredScores.set(id, score);
  }

  return { ids: filteredIds, scores: filteredScores };
}

async function fetchPersonalizedFeedRpc(
  userId: string | null,
  sessionId: string | null,
): Promise<RankedProductRef[]> {
  const { data, error } = await supabase.rpc('get_personalized_feed', {
    p_user_id: userId,
    p_session_id: sessionId,
    p_limit: DISCOVER_PRODUCT_LIMIT,
    p_board_size: 8,
  });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row: { product_id: string; score: number }) => ({
    product_id: row.product_id,
    score: row.score,
  }));
}

export async function fetchPersonalizedProducts(
  userId: string | null,
  sessionId: string | null,
  savedIdsOverride?: Set<string>,
): Promise<{ products: Product[]; scores: Map<string, number> }> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const savedIds = savedIdsOverride ?? (await fetchSavedProductIds(userId));

  const ranked = await fetchPersonalizedFeedRpc(userId, sessionId);
  let orderedIds = ranked.map((r) => r.product_id);
  let scores = new Map<string, number>();
  for (const r of ranked) scores.set(r.product_id, r.score);

  ({ ids: orderedIds, scores } = excludeSavedProducts(orderedIds, scores, savedIds));

  if (!orderedIds.length) {
    throw new Error('No discover products available. Save fewer items or check your catalog.');
  }

  const products = (await fetchProductsByIds(orderedIds.slice(0, DISCOVER_PRODUCT_LIMIT)))
    .filter((product) => !savedIds.has(product.id));

  return { products, scores };
}

export function buildPersonalizedMoodboard(
  products: Product[],
  scores: Map<string, number>,
  count = 8,
): Moodboard {
  const picked = pickMoodboardProductsClustered(products, scores, count);
  const brands = [...new Set(picked.map((p) => p.brand))];
  const brandLabel =
    brands.length === 1
      ? brands[0]
      : brands.length === 2
        ? brands.join(' · ')
        : `${brands[0]} +${brands.length - 1}`;

  return {
    id: `board-${Date.now()}`,
    title: brandLabel,
    subtitle: '',
    products: picked,
  };
}
