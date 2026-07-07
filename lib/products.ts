import { Product, ProductOption, ProductVariant } from '../types/feed';
import {
  DbProductImage,
  DbProductOption,
  DbProductRow,
  DbProductVariant,
} from '../types/database';

export { pickMoodboardProducts } from './moodboardCluster';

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

export function filterProducts(products: Product[], query: string): Product[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return products;

  const tokens = normalized.split(/\s+/).filter((token) => token.length > 0);
  if (!tokens.length) return products;

  return products.filter((product) => {
    const haystack = [product.title, product.brand, ...product.tags].join(' ').toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });
}
