import { supabaseData, isSupabaseConfigured } from './supabaseData';
import { supabase } from './supabase';
import { assembleDiverseBoard } from './boardAssembly';
import { mapRowToProduct, normalizeProductRow } from './products';
import { Product, Moodboard } from '../types/feed';
import { RankedProductRef } from '../types/recommendations';

const DISCOVER_PRODUCT_LIMIT = 60;
const MMR_POOL_SIZE = 80;
const MAX_RPC_LIMIT = 150;
const MIN_POOL_AFTER_SEEN = 24;
// variants/options are left out: the feed never shows them and they were most of the payload.
const PRODUCT_SELECT =
  'id, title, price, compare_at_price, image_url, images, source_url, category, tags, brands(name), created_at';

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

function excludeProductIds(
  ids: string[],
  scores: Map<string, number>,
  excludeIds: Set<string>,
): { ids: string[]; scores: Map<string, number> } {
  if (!excludeIds.size) return { ids, scores };

  const filteredIds = ids.filter((id) => !excludeIds.has(id));
  const filteredScores = new Map<string, number>();
  for (const id of filteredIds) {
    const score = scores.get(id);
    if (score != null) filteredScores.set(id, score);
  }

  return { ids: filteredIds, scores: filteredScores };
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

function rpcLimitForSeenCount(seenCount: number): number {
  return Math.min(
    DISCOVER_PRODUCT_LIMIT + Math.max(seenCount, 0),
    MAX_RPC_LIMIT,
  );
}

async function fetchPersonalizedFeedRpc(
  userId: string | null,
  sessionId: string | null,
  limit = DISCOVER_PRODUCT_LIMIT,
): Promise<RankedProductRef[]> {
  const { data, error } = await supabase.rpc('get_personalized_feed', {
    p_user_id: userId,
    p_session_id: sessionId,
    p_limit: limit,
    p_board_size: 8,
  });

  if (error) throw new Error(error.message);

  return (data ?? []).map(
    (row: { product_id: string; score: number; product?: Record<string, unknown> | null }) => ({
      product_id: row.product_id,
      score: row.score,
      product: row.product ?? null,
    }),
  );
}

async function fetchCatalogFallback(
  seenIds: Set<string>,
  savedIds: Set<string>,
): Promise<{ products: Product[]; scores: Map<string, number> }> {
  const { data, error } = await supabaseData
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(Math.min(200 + seenIds.size, 300));

  if (error) throw new Error(error.message);

  const products = (data ?? [])
    .filter(hasValidImageUrl)
    .map((row) => mapRowToProduct(normalizeProductRow(row)))
    .filter((product) => !seenIds.has(product.id) && !savedIds.has(product.id));

  if (!products.length) {
    throw new Error(
      'No new products available right now. Check back later or browse saved items.',
    );
  }

  const scores = new Map<string, number>();
  products.forEach((product, index) => {
    scores.set(product.id, 1 - index * 0.001);
  });

  return {
    products: products.slice(0, DISCOVER_PRODUCT_LIMIT),
    scores,
  };
}

export async function fetchPersonalizedProducts(
  userId: string | null,
  sessionId: string | null,
  savedIdsOverride?: Set<string>,
  seenProductIds?: Set<string>,
): Promise<{ products: Product[]; scores: Map<string, number> }> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const savedIds = savedIdsOverride ?? (await fetchSavedProductIds(userId));
  const seenIds = seenProductIds ?? new Set<string>();

  let ranked: RankedProductRef[] = [];
  const rpcLimit = rpcLimitForSeenCount(seenIds.size);
  try {
    ranked = await fetchPersonalizedFeedRpc(userId, sessionId, rpcLimit);
  } catch {
    return fetchCatalogFallback(seenIds, savedIds);
  }
  let orderedIds = ranked.map((r) => r.product_id);
  let scores = new Map<string, number>();
  for (const r of ranked) scores.set(r.product_id, r.score);

  ({ ids: orderedIds, scores } = excludeSavedProducts(orderedIds, scores, savedIds));
  ({ ids: orderedIds, scores } = excludeProductIds(orderedIds, scores, seenIds));

  if (orderedIds.length < MIN_POOL_AFTER_SEEN) {
    return fetchCatalogFallback(seenIds, savedIds);
  }

  if (!orderedIds.length) {
    return fetchCatalogFallback(seenIds, savedIds);
  }

  // Migration 004+ returns the product rows with the ranking: no second request.
  const candidateIds = orderedIds.slice(0, MMR_POOL_SIZE);
  const embeddedRows = new Map(
    ranked
      .filter((r) => r.product != null)
      .map((r) => [r.product_id, r.product as Record<string, unknown>]),
  );
  const fetched = candidateIds.every((id) => embeddedRows.has(id))
    ? candidateIds
        .map((id) => embeddedRows.get(id)!)
        .filter(hasValidImageUrl)
        .map((row) => mapRowToProduct(normalizeProductRow(row)))
    : await fetchProductsByIds(candidateIds);

  const products = fetched.filter(
    (product) => !savedIds.has(product.id) && !seenIds.has(product.id),
  );

  if (!products.length) {
    return fetchCatalogFallback(seenIds, savedIds);
  }

  products.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));

  const finalScores = new Map<string, number>();
  products.forEach((product) => {
    finalScores.set(product.id, scores.get(product.id) ?? 0);
  });

  return {
    products: products.slice(0, DISCOVER_PRODUCT_LIMIT),
    scores: finalScores,
  };
}

export function buildPersonalizedMoodboard(
  products: Product[],
  scores: Map<string, number>,
  count = 8,
  excludeIds: Set<string> = new Set(),
): Moodboard {
  const picked = assembleDiverseBoard(products, scores, {
    count,
    excludeIds,
  });
  const brands = [...new Set(picked.map((p) => p.brand))];
  const brandLabel =
    brands.length >= 4
      ? `${brands.slice(0, 2).join(' · ')} +${brands.length - 2}`
      : brands.length === 3
        ? brands.join(' · ')
        : brands.length === 2
          ? brands.join(' · ')
          : brands[0] ?? 'Discover';

  return {
    id: `board-${Date.now()}`,
    title: brandLabel,
    subtitle: '',
    products: picked,
  };
}
