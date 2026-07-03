import { Product } from '../types/feed';

function tagSet(product: Product): Set<string> {
  return new Set(product.tags.map((tag) => tag.toLowerCase()));
}

/** Cheap similarity for MMR — same brand / overlapping tags / category. */
export function productSimilarity(a: Product, b: Product): number {
  if (a.id === b.id) return 1;

  let sim = 0;
  if (a.brand === b.brand) sim += 0.85;

  const tagsA = tagSet(a);
  let sharedTags = 0;
  for (const tag of b.tags) {
    if (tagsA.has(tag.toLowerCase())) sharedTags += 1;
  }
  if (sharedTags > 0) sim += Math.min(sharedTags * 0.12, 0.36);

  const catA = a.tags[0]?.toLowerCase();
  const catB = b.tags[0]?.toLowerCase();
  if (catA && catB && catA === catB) sim += 0.1;

  return Math.min(sim, 1);
}

/**
 * Maximal Marginal Relevance — pick relevant items that are not too similar to already-picked items.
 */
export function mmrRerank(
  products: Product[],
  scores: Map<string, number>,
  limit: number,
  lambda = 0.72,
): Product[] {
  if (!products.length) return [];

  const pool = [...products].sort(
    (a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0),
  );
  const picked: Product[] = [];
  const remaining = new Set(pool);

  while (picked.length < limit && remaining.size > 0) {
    let best: Product | null = null;
    let bestScore = -Infinity;

    for (const candidate of remaining) {
      const relevance = scores.get(candidate.id) ?? 0;
      let maxSim = 0;
      for (const selected of picked) {
        maxSim = Math.max(maxSim, productSimilarity(candidate, selected));
      }
      const mmr = lambda * relevance - (1 - lambda) * maxSim;
      if (mmr > bestScore) {
        bestScore = mmr;
        best = candidate;
      }
    }

    if (!best) break;
    picked.push(best);
    remaining.delete(best);
  }

  return picked;
}

export function applyBrandFatigue(
  products: Product[],
  scores: Map<string, number>,
  sessionBrandCounts: Map<string, number>,
): Map<string, number> {
  const adjusted = new Map<string, number>();
  for (const product of products) {
    const base = scores.get(product.id) ?? 0;
    const brandShows = sessionBrandCounts.get(product.brand) ?? 0;
    const penalty = Math.min(brandShows * 0.08, 0.4);
    adjusted.set(product.id, Math.max(base - penalty, 0));
  }
  return adjusted;
}
