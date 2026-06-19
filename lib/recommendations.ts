import { supabaseData, isSupabaseConfigured } from './supabaseData';
import { supabase } from './supabase';
import { mapRowToProduct, normalizeProductRow } from './products';
import { Product, Moodboard } from '../types/feed';
import { FeedExperimentBucket, RankedProductRef } from '../types/recommendations';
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

async function fetchAllActiveProductRows(): Promise<Record<string, unknown>[]> {
  const { data, error } = await supabaseData
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .not('image_url', 'is', null);

  if (error) throw new Error(error.message);
  return (data ?? []).filter(hasValidImageUrl);
}

function shuffle<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

interface RuleRankContext {
  savedIds: Set<string>;
  brandWeights: Record<string, number>;
  tagWeights: Record<string, number>;
  personalTags: string[];
  priceMin: number | null;
  priceMax: number | null;
  ctrByProduct: Record<string, number>;
  sessionSeenIds: Set<string>;
}

function scoreProductRuleBased(
  product: Product,
  ctx: RuleRankContext,
  explorationRate: number,
): number {
  let score = 0;

  for (const tag of product.tags) {
    score += (ctx.tagWeights[tag.toLowerCase()] ?? 0) * 0.03;
  }

  for (const tag of ctx.personalTags) {
    if (product.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      score += 0.05;
    }
  }

  score += (ctx.brandWeights[product.brand] ?? 0) * 0.05;

  if (ctx.savedIds.has(product.id)) score += 0.15;

  score += (ctx.ctrByProduct[product.id] ?? 0) * 0.2;

  if (ctx.priceMin != null && ctx.priceMax != null) {
    if (product.price >= ctx.priceMin * 0.7 && product.price <= ctx.priceMax * 1.3) {
      score += 0.1;
    }
  } else {
    score += 0.05;
  }

  if (ctx.sessionSeenIds.has(product.id)) score -= 0.15;

  score += Math.random() * explorationRate;
  return score;
}

async function buildRuleRankContext(
  userId: string | null,
  sessionId: string | null,
): Promise<RuleRankContext> {
  const ctx: RuleRankContext = {
    savedIds: new Set(),
    brandWeights: {},
    tagWeights: {},
    personalTags: [],
    priceMin: null,
    priceMax: null,
    ctrByProduct: {},
    sessionSeenIds: new Set(),
  };

  if (!userId || !isSupabaseConfigured) return ctx;

  const [tasteRes, profileRes, savedRes, eventsRes, sessionRes] = await Promise.all([
    supabase
      .from('user_taste_profiles')
      .select('brand_weights, tag_weights, price_min, price_max, event_count')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.from('profiles').select('personal_tags').eq('id', userId).maybeSingle(),
    supabase.from('saved_items').select('product_id').eq('user_id', userId),
    supabase.from('user_events').select('product_id, event_type').limit(5000),
    sessionId
      ? supabase
          .from('user_events')
          .select('product_id')
          .eq('session_id', sessionId)
          .eq('event_type', 'impression')
          .gte('created_at', new Date(Date.now() - 30 * 60 * 1000).toISOString())
      : Promise.resolve({ data: [] }),
  ]);

  if (tasteRes.data) {
    ctx.brandWeights = (tasteRes.data.brand_weights as Record<string, number>) ?? {};
    ctx.tagWeights = (tasteRes.data.tag_weights as Record<string, number>) ?? {};
    ctx.priceMin = tasteRes.data.price_min;
    ctx.priceMax = tasteRes.data.price_max;
  }

  if (profileRes.data?.personal_tags) {
    ctx.personalTags = profileRes.data.personal_tags;
  }

  for (const row of savedRes.data ?? []) {
    ctx.savedIds.add(row.product_id);
  }

  const impressions: Record<string, number> = {};
  const clicks: Record<string, number> = {};
  for (const row of eventsRes.data ?? []) {
    if (row.event_type === 'impression') {
      impressions[row.product_id] = (impressions[row.product_id] ?? 0) + 1;
    }
    if (row.event_type === 'shop_click') {
      clicks[row.product_id] = (clicks[row.product_id] ?? 0) + 1;
    }
  }
  for (const productId of new Set([...Object.keys(impressions), ...Object.keys(clicks)])) {
    ctx.ctrByProduct[productId] =
      (clicks[productId] ?? 0) / Math.max(impressions[productId] ?? 1, 1);
  }

  for (const row of sessionRes.data ?? []) {
    ctx.sessionSeenIds.add(row.product_id);
  }

  return ctx;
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

  return (data ?? []).map(
    (row: { product_id: string; score: number; feed_bucket: FeedExperimentBucket }) => ({
      product_id: row.product_id,
      score: row.score,
      feed_bucket: row.feed_bucket,
    }),
  );
}

export async function fetchPersonalizedProducts(
  userId: string | null,
  sessionId: string | null,
): Promise<{ products: Product[]; feedBucket: FeedExperimentBucket; scores: Map<string, number> }> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const rows = await fetchAllActiveProductRows();
  const productMap = new Map<string, Product>();
  for (const row of rows) {
    const product = mapRowToProduct(normalizeProductRow(row));
    productMap.set(product.id, product);
  }

  const scores = new Map<string, number>();
  let feedBucket: FeedExperimentBucket = 'personalized';
  let orderedIds: string[] = [];

  try {
    const ranked = await fetchPersonalizedFeedRpc(userId, sessionId);
    if (ranked.length) {
      feedBucket = ranked[0].feed_bucket;
      orderedIds = ranked.map((r) => r.product_id);
      for (const r of ranked) scores.set(r.product_id, r.score);
    }
  } catch {
    const ctx = await buildRuleRankContext(userId, sessionId);
    const explorationRate = userId ? 0.12 : 0.2;
    const products = [...productMap.values()];
    const ranked = products
      .map((p) => ({
        product: p,
        score: scoreProductRuleBased(p, ctx, explorationRate),
      }))
      .sort((a, b) => b.score - a.score);

    orderedIds = ranked.map((r) => r.product.id);
    for (const r of ranked) scores.set(r.product.id, r.score);
  }

  if (!orderedIds.length) {
    orderedIds = shuffle([...productMap.keys()]);
  }

  const products = orderedIds
    .map((id) => productMap.get(id))
    .filter((p): p is Product => p != null)
    .slice(0, DISCOVER_PRODUCT_LIMIT);

  return { products, feedBucket, scores };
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

export async function getFeedExperimentBucket(
  userId: string,
): Promise<FeedExperimentBucket> {
  const { data, error } = await supabase.rpc('get_feed_experiment_bucket', {
    p_user_id: userId,
  });

  if (error || !data) {
    return userId.charCodeAt(0) % 2 === 0 ? 'personalized' : 'control';
  }

  return data as FeedExperimentBucket;
}
