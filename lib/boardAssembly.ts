import { Product } from '../types/feed';

const DEFAULT_BOARD_SIZE = 8;
const MAX_PER_BRAND = 3;
const MAX_PER_CATEGORY = 2;

export interface BoardAssemblyOptions {
  count?: number;
  excludeIds?: Set<string>;
  sessionBrandCounts?: Map<string, number>;
}

function primaryCategory(product: Product): string {
  return product.tags[0]?.toLowerCase().trim() || 'other';
}

/**
 * Pick the highest-scored products with brand and category diversity caps.
 */
export function assembleDiverseBoard(
  products: Product[],
  scores: Map<string, number>,
  options: BoardAssemblyOptions = {},
): Product[] {
  const count = options.count ?? DEFAULT_BOARD_SIZE;
  const excludeIds = options.excludeIds ?? new Set<string>();

  const eligible = products
    .filter((product) => !excludeIds.has(product.id))
    .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));

  const picked: Product[] = [];
  const brandCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();

  for (const product of eligible) {
    if (picked.length >= count) break;

    const brandCount = brandCounts.get(product.brand) ?? 0;
    if (brandCount >= MAX_PER_BRAND) continue;

    const category = primaryCategory(product);
    const categoryCount = categoryCounts.get(category) ?? 0;
    if (categoryCount >= MAX_PER_CATEGORY) continue;

    picked.push(product);
    brandCounts.set(product.brand, brandCount + 1);
    categoryCounts.set(category, categoryCount + 1);
  }

  if (picked.length < count) {
    for (const product of eligible) {
      if (picked.length >= count) break;
      if (picked.some((item) => item.id === product.id)) continue;

      const brandCount = brandCounts.get(product.brand) ?? 0;
      if (brandCount >= MAX_PER_BRAND) continue;

      picked.push(product);
      brandCounts.set(product.brand, brandCount + 1);
    }
  }

  return picked;
}
