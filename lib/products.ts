import { supabaseData, isSupabaseConfigured } from './supabaseData';
import { Product, Moodboard, ProductOption, ProductVariant } from '../types/feed';
import {
  DbProductImage,
  DbProductOption,
  DbProductRow,
  DbProductVariant,
} from '../types/database';

const DISCOVER_PRODUCT_LIMIT = 60;

function parseImages(images: DbProductImage[] | null | undefined, fallbackUrl: string): string[] {
  const urls = (images ?? [])
    .slice()
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((image) => image.src)
    .filter((url) => url.trim().length > 0);

  if (urls.length > 0) return urls;
  return fallbackUrl.trim().length > 0 ? [fallbackUrl] : [];
}

function parseVariants(variants: DbProductVariant[] | null | undefined): ProductVariant[] {
  return (variants ?? []).map((variant) => ({
    id: String(variant.id),
    title: variant.title,
    price: Number(variant.price),
    compareAtPrice:
      variant.compare_at_price == null ? null : Number(variant.compare_at_price),
    option1: variant.option1 ?? null,
    option2: variant.option2 ?? null,
    option3: variant.option3 ?? null,
    available: Boolean(variant.available),
  }));
}

function parseOptions(options: DbProductOption[] | null | undefined): ProductOption[] {
  return (options ?? []).map((option) => ({
    name: option.name,
    values: option.values ?? [],
  }));
}

export function mapRowToProduct(row: DbProductRow): Product {
  const tags = row.tags?.length
    ? row.tags
    : row.category
      ? [row.category.toLowerCase()]
      : [];

  const imageUrls = parseImages(row.images, row.image_url);

  return {
    id: row.id,
    title: row.title,
    brand: row.brands?.name ?? 'Unknown',
    price: row.price,
    compareAtPrice: row.compare_at_price == null ? null : Number(row.compare_at_price),
    imageUrl: imageUrls[0] ?? row.image_url,
    imageUrls,
    sourceUrl: row.source_url?.trim() || null,
    tags,
    variants: parseVariants(row.variants),
    options: parseOptions(row.options),
  };
}

export function normalizeProductRow(row: Record<string, unknown>): DbProductRow {
  const brands = row.brands;
  const brand =
    brands && typeof brands === 'object' && !Array.isArray(brands) && 'name' in brands
      ? (brands as { name: string })
      : null;

  const images = Array.isArray(row.images)
    ? (row.images as DbProductImage[])
    : null;
  const variants = Array.isArray(row.variants)
    ? (row.variants as DbProductVariant[])
    : null;
  const options = Array.isArray(row.options)
    ? (row.options as DbProductOption[])
    : null;

  return {
    id: String(row.id),
    title: String(row.title),
    price: Number(row.price),
    compare_at_price:
      row.compare_at_price == null || row.compare_at_price === ''
        ? null
        : Number(row.compare_at_price),
    image_url: String(row.image_url ?? ''),
    images,
    source_url:
      typeof row.source_url === 'string' && row.source_url.trim().length > 0
        ? row.source_url.trim()
        : null,
    category: row.category ? String(row.category) : null,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : null,
    brands: brand,
    variants,
    options,
  };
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
    .select(
      'id, title, price, compare_at_price, image_url, images, source_url, category, tags, variants, options, brands(name)',
    )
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
