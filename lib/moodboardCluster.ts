import { Product } from '../types/feed';

const DEFAULT_BOARD_SIZE = 8;
const MAX_PER_BRAND = 2;

function shuffle<T>(items: T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function groupByBrand(
  products: Product[],
  scores: Map<string, number>,
): Map<string, Product[]> {
  const byBrand = new Map<string, Product[]>();

  for (const product of products) {
    const list = byBrand.get(product.brand) ?? [];
    list.push(product);
    byBrand.set(product.brand, list);
  }

  for (const list of byBrand.values()) {
    list.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  }

  return byBrand;
}

/**
 * Round-robin pick across brands so each board spans multiple collections.
 * At most MAX_PER_BRAND items per brand on an 8-item board.
 */
export function pickMoodboardProductsClustered(
  products: Product[],
  scores: Map<string, number>,
  count = DEFAULT_BOARD_SIZE,
  excludeIds: Set<string> = new Set(),
): Product[] {
  if (!products.length) return [];

  const eligible = products.filter((product) => !excludeIds.has(product.id));
  if (!eligible.length) return [];

  const target = Math.min(count, eligible.length);
  const byBrand = groupByBrand(eligible, scores);
  const brandOrder = shuffle(
    [...byBrand.keys()].sort((a, b) => {
      const topA = scores.get(byBrand.get(a)![0].id) ?? 0;
      const topB = scores.get(byBrand.get(b)![0].id) ?? 0;
      return topB - topA;
    }),
  );

  const picked: Product[] = [];
  const brandCounts = new Map<string, number>();
  const pickedIds = new Set<string>();

  for (let round = 0; round < MAX_PER_BRAND && picked.length < target; round++) {
    for (const brand of brandOrder) {
      if (picked.length >= target) break;

      const taken = brandCounts.get(brand) ?? 0;
      if (taken > round) continue;

      const candidate = byBrand.get(brand)?.[taken];
      if (!candidate || pickedIds.has(candidate.id)) continue;

      picked.push(candidate);
      pickedIds.add(candidate.id);
      brandCounts.set(brand, taken + 1);
    }
  }

  if (picked.length < target) {
    const remaining = eligible
      .filter((product) => !pickedIds.has(product.id))
      .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));

    for (const product of remaining) {
      if (picked.length >= target) break;
      const taken = brandCounts.get(product.brand) ?? 0;
      if (taken >= MAX_PER_BRAND) continue;

      picked.push(product);
      pickedIds.add(product.id);
      brandCounts.set(product.brand, taken + 1);
    }
  }

  return picked.slice(0, target);
}

export function pickMoodboardProducts(products: Product[], count = 8): Product[] {
  if (!products.length) return [];
  const scores = new Map(products.map((p) => [p.id, Math.random()]));
  return pickMoodboardProductsClustered(products, scores, count);
}
