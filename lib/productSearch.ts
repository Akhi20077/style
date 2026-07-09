import { supabase, isSupabaseConfigured } from './supabase';
import { supabaseData } from './supabaseData';
import { mapRowToProduct, normalizeProductRow } from './products';
import { Product } from '../types/feed';

const PRODUCT_SELECT =
  'id, title, price, compare_at_price, image_url, images, source_url, category, tags, variants, options, brands(name), created_at';

const HF_INFERENCE_ENDPOINT = process.env.EXPO_PUBLIC_HF_INFERENCE_ENDPOINT ?? '';
const HF_API_KEY = process.env.EXPO_PUBLIC_HUGGINGFACE_API_KEY ?? '';

export interface ProductSearchResult {
  products: Product[];
  scores: Map<string, number>;
}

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

function flattenEmbedding(payload: unknown): number[] | null {
  if (!Array.isArray(payload)) return null;

  if (payload.length === 512 && typeof payload[0] === 'number') {
    return payload as number[];
  }

  if (Array.isArray(payload[0])) {
    const nested = payload[0];
    if (Array.isArray(nested[0])) {
      return (nested[0] as number[]).slice(0, 512);
    }
    return (nested as number[]).slice(0, 512);
  }

  return null;
}

async function embedViaHfEndpoint(text: string, signal?: AbortSignal): Promise<number[]> {
  let response: Response;
  try {
    response = await fetch(HF_INFERENCE_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inputs: text }),
      signal,
    });
  } catch {
    throw new Error('Could not reach AI search. Check your internet connection.');
  }

  if (response.status === 503) {
    throw new Error('AI model is warming up. Wait a few seconds and try again.');
  }

  if (!response.ok) {
    throw new Error('AI search is temporarily unavailable. Check your Hugging Face endpoint.');
  }

  const embedding = flattenEmbedding(await response.json());
  if (!embedding || embedding.length !== 512) {
    throw new Error('AI search returned an unexpected result. Try again.');
  }

  return embedding;
}

async function embedViaSupabaseFunction(text: string): Promise<number[]> {
  const { data, error } = await supabase.functions.invoke('embed-search', {
    body: { query: text },
  });

  if (error) {
    const detail = error.message ?? 'Unknown error';
    if (/not found|404|function/i.test(detail)) {
      throw new Error('AI search is not deployed yet.');
    }
    throw new Error(`AI search failed: ${detail}`);
  }

  const embedding = (data as { embedding?: number[]; error?: string } | null)?.embedding;
  const serverError = (data as { error?: string } | null)?.error;

  if (serverError) {
    throw new Error(serverError);
  }

  if (!embedding || embedding.length !== 512) {
    throw new Error('AI search returned an unexpected result. Try again.');
  }

  return embedding;
}

async function embedQuery(text: string, signal?: AbortSignal): Promise<number[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }

  if (HF_INFERENCE_ENDPOINT && HF_API_KEY) {
    return embedViaHfEndpoint(text, signal);
  }

  return embedViaSupabaseFunction(text);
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

export async function searchProducts(
  query: string,
  limit = 40,
  signal?: AbortSignal,
): Promise<ProductSearchResult> {
  const trimmed = query.trim();
  if (!trimmed || !isSupabaseConfigured) {
    return { products: [], scores: new Map() };
  }

  const embedding = await embedQuery(trimmed, signal);

  const { data: rows, error: rpcError } = await supabase.rpc('search_products_by_embedding', {
    p_embedding: `[${embedding.join(',')}]`,
    p_limit: limit,
  });

  if (rpcError) throw new Error(rpcError.message);

  const ranked = (rows ?? []) as { product_id: string; score: number }[];
  const scores = new Map<string, number>();
  for (const row of ranked) scores.set(row.product_id, row.score);

  const products = await fetchProductsByIds(ranked.map((r) => r.product_id));
  return { products, scores };
}

export async function searchSimilarProducts(
  productId: string,
  limit = 40,
  signal?: AbortSignal,
): Promise<ProductSearchResult> {
  if (!productId || !isSupabaseConfigured) {
    return { products: [], scores: new Map() };
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const { data: rows, error: rpcError } = await supabase.rpc('search_similar_products', {
    p_product_id: productId,
    p_limit: limit,
  });

  if (rpcError) throw new Error(rpcError.message);

  const ranked = (rows ?? []) as { product_id: string; score: number }[];
  const scores = new Map<string, number>();
  for (const row of ranked) scores.set(row.product_id, row.score);

  const products = await fetchProductsByIds(ranked.map((r) => r.product_id));
  return { products, scores };
}

export function isSemanticSearchAvailable(): boolean {
  return isSupabaseConfigured;
}
