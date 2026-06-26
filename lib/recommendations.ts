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

/** Spread the ranked pool across brands before board assembly. */
function interleaveProductsByBrand(
  products: Product[],
  scores: Map<string, number>,
): Product[] {
  if (products.length <= 1) return products;

  const byBrand = new Map<string, Product[]>();
  for (const product of products) {
    const list = byBrand.get(product.brand) ?? [];
    list.push(product);
    byBrand.set(product.brand, list);
  }

  for (const list of byBrand.values()) {
    list.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  }

  const brands = [...byBrand.keys()].sort((a, b) => {
    const topA = scores.get(byBrand.get(a)![0].id) ?? 0;
    const topB = scores.get(byBrand.get(b)![0].id) ?? 0;
    return topB - topA;
  });

  const interleaved: Product[] = [];
  const seen = new Set<string>();
  let depth = 0;

  while (interleaved.length < products.length) {
    let added = false;
    for (const brand of brands) {
      const product = byBrand.get(brand)?.[depth];
      if (!product || seen.has(product.id)) continue;
      interleaved.push(product);
      seen.add(product.id);
      added = true;
    }
    if (!added) break;
    depth++;
  }

  for (const product of products) {
    if (!seen.has(product.id)) interleaved.push(product);
  }

  return interleaved;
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

async function fetchCatalogFallback(
  seenIds: Set<string>,
  includeSaved: boolean,
  savedIds: Set<string>,
): Promise<{ products: Product[]; scores: Map<string, number> }> {
  const { data, error } = await supabaseData
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(120);

  if (error) throw new Error(error.message);

  let products = (data ?? [])
    .filter(hasValidImageUrl)
    .map((row) => mapRowToProduct(normalizeProductRow(row)));

  if (!includeSaved && savedIds.size > 0) {
    products = products.filter((product) => !savedIds.has(product.id));
  }

  if (seenIds.size > 0) {
    const unseen = products.filter((product) => !seenIds.has(product.id));
    if (unseen.length >= 8) {
      products = unseen;
    }
  }

  if (!products.length) {
    throw new Error(
      'No discover products available. Import more catalog items or check your Supabase setup.',
    );
  }

  const scores = new Map<string, number>();
  products.forEach((product, index) => {
    scores.set(product.id, 1 - index * 0.001);
  });

  return {
    products: interleaveProductsByBrand(products.slice(0, DISCOVER_PRODUCT_LIMIT), scores),
    scores,
  };
}

export async function fetchPersonalizedProducts(
  userId: string | null,
  sessionId: string | null,
  savedIdsOverride?: Set<string>,
  seenProductIds?: Set<string>,
  options?: { allowSavedFallback?: boolean },
): Promise<{ products: Product[]; scores: Map<string, number> }> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const savedIds = savedIdsOverride ?? (await fetchSavedProductIds(userId));
  const seenIds = seenProductIds ?? new Set<string>();
  const allowSavedFallback = options?.allowSavedFallback ?? true;

  let ranked: RankedProductRef[] = [];
  try {
    ranked = await fetchPersonalizedFeedRpc(userId, sessionId);
  } catch {
    return fetchCatalogFallback(seenIds, allowSavedFallback, savedIds);
  }
  let orderedIds = ranked.map((r) => r.product_id);
  let scores = new Map<string, number>();
  for (const r of ranked) scores.set(r.product_id, r.score);

  ({ ids: orderedIds, scores } = excludeSavedProducts(orderedIds, scores, savedIds));
  ({ ids: orderedIds, scores } = excludeProductIds(orderedIds, scores, seenIds));

  if (!orderedIds.length && seenIds.size > 0) {
    orderedIds = ranked.map((r) => r.product_id);
    scores = new Map<string, number>();
    for (const r of ranked) scores.set(r.product_id, r.score);
    ({ ids: orderedIds, scores } = excludeSavedProducts(orderedIds, scores, savedIds));
  }

  if (!orderedIds.length) {
    return fetchCatalogFallback(seenIds, allowSavedFallback, savedIds);
  }

  let products = interleaveProductsByBrand(
    (await fetchProductsByIds(orderedIds.slice(0, DISCOVER_PRODUCT_LIMIT))).filter(
      (product) => !savedIds.has(product.id),
    ),
    scores,
  );

  if (!products.length) {
    return fetchCatalogFallback(seenIds, allowSavedFallback, savedIds);
  }

  return { products, scores };
}

export function buildPersonalizedMoodboard(
  products: Product[],
  scores: Map<string, number>,
  count = 8,
  excludeIds: Set<string> = new Set(),
): Moodboard {
  const picked = pickMoodboardProductsClustered(products, scores, count, excludeIds);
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
