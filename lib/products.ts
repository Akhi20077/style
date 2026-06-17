import { supabaseData, isSupabaseConfigured } from './supabaseData';
import { Product, Moodboard } from '../types/feed';
import { DbProductRow } from '../types/database';

const DISCOVER_PRODUCT_LIMIT = 60;

export function mapRowToProduct(row: DbProductRow & { description?: string | null }): Product {
  const tags = row.tags?.length
    ? row.tags
    : row.category
      ? [row.category.toLowerCase()]
      : [];

  return {
    id: row.id,
    title: row.title,
    brand: row.brands?.name ?? 'Unknown',
    price: row.price,
    imageUrl: row.image_url,
    sourceUrl: row.source_url?.trim() || null,
    tags,
    description: row.description ?? null,
  };
}

export function normalizeProductRow(row: Record<string, unknown>): DbProductRow {
  const brands = row.brands;
  const brand =
    brands && typeof brands === 'object' && !Array.isArray(brands) && 'name' in brands
      ? (brands as { name: string })
      : null;

  return {
    id: String(row.id),
    title: String(row.title),
    price: Number(row.price),
    image_url: String(row.image_url),
    source_url:
      typeof row.source_url === 'string' && row.source_url.trim().length > 0
        ? row.source_url.trim()
        : null,
    category: row.category ? String(row.category) : null,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : null,
    brands: brand,
  };
}

function hasValidImageUrl(row: Record<string, unknown>): boolean {
  const url = row.image_url;
  return typeof url === 'string' && url.trim().length > 0;
}

function shuffle<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

export async function fetchDiscoverProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const { data, error } = await supabaseData
    .from('products')
    .select('id, title, price, image_url, source_url, category, tags, brands(name)')
    .eq('is_active', true)
    .not('image_url', 'is', null);

  if (error) {
    throw new Error(error.message);
  }

  const rows = (data ?? []).filter(hasValidImageUrl);
  const shuffled = shuffle(rows);

  return shuffled
    .slice(0, DISCOVER_PRODUCT_LIMIT)
    .map((row) => mapRowToProduct(normalizeProductRow(row)));
}

export function filterProducts(products: Product[], query: string): Product[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return products;

  return products.filter(
    (product) =>
      product.title.toLowerCase().includes(normalized) ||
      product.brand.toLowerCase().includes(normalized) ||
      product.tags.some((tag) => tag.toLowerCase().includes(normalized)),
  );
}

export function pickMoodboardProducts(products: Product[], count = 8): Product[] {
  if (!products.length) return [];
  return shuffle(products).slice(0, Math.min(count, products.length));
}

export function buildMoodboard(products: Product[]): Moodboard {
  const brands = [...new Set(products.map((p) => p.brand))];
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
    products,
  };
}

export async function fetchProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Check your .env file.');
  }

  const { data, error } = await supabaseData
    .from('products')
    .select('id, title, description, price, image_url, source_url, category, tags, brands(name)')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data || !hasValidImageUrl(data)) {
    return null;
  }

  return mapRowToProduct(
    normalizeProductRow(data) as DbProductRow & { description?: string | null },
  );
}
