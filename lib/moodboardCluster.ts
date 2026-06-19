import { Product } from '../types/feed';

const MAX_PER_BRAND = 2;

function shuffle<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * Picks moodboard products from a ranked pool with brand caps and score priority.
 * When scores are tied, prefers visual variety via tag spread.
 */
export function pickMoodboardProductsClustered(
  products: Product[],
  scores: Map<string, number>,
  count = 8,
): Product[] {
  if (!products.length) return [];

  const target = Math.min(count, products.length);
  const sorted = [...products].sort(
    (a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0),
  );

  const pool = sorted.slice(0, Math.max(target * 3, 20));
  const picked: Product[] = [];
  const brandCounts = new Map<string, number>();
  const usedTags = new Set<string>();

  for (const product of pool) {
    if (picked.length >= target) break;

    const brandCount = brandCounts.get(product.brand) ?? 0;
    if (brandCount >= MAX_PER_BRAND) continue;

    const tagOverlap = product.tags.filter((t) => usedTags.has(t.toLowerCase())).length;
    const score = scores.get(product.id) ?? 0;

    // Skip low-score items with heavy tag overlap unless we need fill
    if (picked.length >= target * 0.6 && tagOverlap >= 2 && score < 0.3) continue;

    picked.push(product);
    brandCounts.set(product.brand, brandCount + 1);
    for (const tag of product.tags) usedTags.add(tag.toLowerCase());
  }

  if (picked.length < Math.min(4, target)) {
    for (const product of shuffle(sorted)) {
      if (picked.some((p) => p.id === product.id)) continue;
      const brandCount = brandCounts.get(product.brand) ?? 0;
      if (brandCount >= MAX_PER_BRAND) continue;
      picked.push(product);
      brandCounts.set(product.brand, brandCount + 1);
      if (picked.length >= target) break;
    }
  }

  return picked.slice(0, target);
}

export function pickMoodboardProducts(products: Product[], count = 8): Product[] {
  if (!products.length) return [];
  const scores = new Map(products.map((p) => [p.id, Math.random()]));
  return pickMoodboardProductsClustered(products, scores, count);
}
