import { isSupabaseConfigured, supabaseData } from './supabaseData';
import { FilterFacets } from '../types/filters';

export async function fetchFilterFacets(): Promise<FilterFacets> {
  if (!isSupabaseConfigured) {
    return { brands: [], tags: [] };
  }

  const { data, error } = await supabaseData
    .from('products')
    .select('tags, category, brands(name)')
    .eq('is_active', true)
    .limit(1000);

  if (error || !data) {
    return { brands: [], tags: [] };
  }

  const brandSet = new Set<string>();
  const tagSet = new Set<string>();

  for (const row of data) {
    const brands = row.brands as { name: string } | { name: string }[] | null;
    const brandName = Array.isArray(brands) ? brands[0]?.name : brands?.name;
    if (brandName) brandSet.add(brandName);

    const tags = row.tags;
    if (Array.isArray(tags)) {
      for (const tag of tags) {
        if (typeof tag === 'string' && tag.trim()) {
          tagSet.add(tag.trim());
        }
      }
    }

    const category = row.category;
    if (typeof category === 'string' && category.trim()) {
      tagSet.add(category.trim());
    }
  }

  return {
    brands: [...brandSet].sort((a, b) => a.localeCompare(b)),
    tags: [...tagSet].sort((a, b) => a.localeCompare(b)),
  };
}
