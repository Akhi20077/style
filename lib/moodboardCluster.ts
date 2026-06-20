import { Product } from '../types/feed';

const DEFAULT_BOARD_SIZE = 8;

function shuffle<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function maxPerBrand(products: Product[], target: number): number {
  const brandCount = new Set(products.map((p) => p.brand)).size || 1;
  return Math.max(2, Math.ceil(target / brandCount));
}

/**
 * Picks moodboard products from a ranked pool with score priority.
 * Brand cap scales with catalog diversity so single/two-brand pools still fill the board.
 */
export function pickMoodboardProductsClustered(
  products: Product[],
  scores: Map<string, number>,
  count = DEFAULT_BOARD_SIZE,
): Product[] {
  if (!products.length) return [];

  const target = Math.min(count, products.length);
  const sorted = [...products].sort(
    (a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0),
  );

  const brandLimit = maxPerBrand(sorted, target);
  const pool = sorted.slice(0, Math.max(target * 3, 24));
  const picked: Product[] = [];
  const brandCounts = new Map<string, number>();

  const tryPick = (product: Product) => {
    if (picked.length >= target) return false;
    if (picked.some((p) => p.id === product.id)) return false;

    const brandCount = brandCounts.get(product.brand) ?? 0;
    if (brandCount >= brandLimit) return false;

    picked.push(product);
    brandCounts.set(product.brand, brandCount + 1);
    return true;
  };

  for (const product of pool) {
    if (picked.length >= target) break;
    tryPick(product);
  }

  if (picked.length < target) {
    for (const product of shuffle(sorted)) {
      if (picked.length >= target) break;
      tryPick(product);
    }
  }

  return picked.slice(0, target);
}

export function pickMoodboardProducts(products: Product[], count = 8): Product[] {
  if (!products.length) return [];
  const scores = new Map(products.map((p) => [p.id, Math.random()]));
  return pickMoodboardProductsClustered(products, scores, count);
}
