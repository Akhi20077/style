import { CollectionDetail, CollectionSummary } from '../types/collections';
import { Product } from '../types/feed';
import { mapRowToProduct, normalizeProductRow } from './products';
import { isSupabaseConfigured, supabase } from './supabase';

const PRODUCT_SELECT = `
  id,
  title,
  price,
  compare_at_price,
  image_url,
  images,
  source_url,
  category,
  tags,
  variants,
  options,
  brands (name)
`;

interface DbCollectionRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

function mapProductFromJoin(raw: unknown): Product | null {
  const product = Array.isArray(raw) ? raw[0] : raw;
  if (!product || typeof product !== 'object') return null;
  const normalized = normalizeProductRow(product as Record<string, unknown>);
  if (!normalized.image_url && !normalized.images?.length) return null;
  return mapRowToProduct(normalized);
}

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

export async function fetchUserCollections(userId: string): Promise<CollectionSummary[]> {
  requireSupabase();

  const { data: collections, error } = await supabase
    .from('collections')
    .select('id, user_id, name, description, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  if (!collections?.length) return [];

  const collectionIds = collections.map((c) => c.id);

  const { data: items, error: itemsError } = await supabase
    .from('collection_items')
    .select(`
      collection_id,
      created_at,
      products (
        id,
        image_url,
        images
      )
    `)
    .in('collection_id', collectionIds)
    .order('created_at', { ascending: false });

  if (itemsError) throw new Error(itemsError.message);

  const previewsByCollection = new Map<string, string[]>();
  const countsByCollection = new Map<string, number>();

  for (const item of items ?? []) {
    const collectionId = item.collection_id as string;
    countsByCollection.set(collectionId, (countsByCollection.get(collectionId) ?? 0) + 1);

    const product = mapProductFromJoin(item.products);
    if (!product) continue;

    const previews = previewsByCollection.get(collectionId) ?? [];
    if (previews.length < 4) {
      previews.push(product.imageUrl);
      previewsByCollection.set(collectionId, previews);
    }
  }

  return (collections as DbCollectionRow[]).map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    itemCount: countsByCollection.get(row.id) ?? 0,
    previewImages: previewsByCollection.get(row.id) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function fetchCollectionDetail(collectionId: string): Promise<CollectionDetail | null> {
  requireSupabase();

  const { data: collection, error } = await supabase
    .from('collections')
    .select('id, user_id, name, description, created_at, updated_at')
    .eq('id', collectionId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!collection) return null;

  const { data: items, error: itemsError } = await supabase
    .from('collection_items')
    .select(`
      product_id,
      created_at,
      products (${PRODUCT_SELECT})
    `)
    .eq('collection_id', collectionId)
    .order('created_at', { ascending: false });

  if (itemsError) throw new Error(itemsError.message);

  const products = (items ?? [])
    .map((row) => mapProductFromJoin(row.products))
    .filter((p): p is Product => p !== null);

  const row = collection as DbCollectionRow;

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    itemCount: products.length,
    previewImages: products.slice(0, 4).map((p) => p.imageUrl),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    products,
  };
}

export async function createCollection(
  userId: string,
  name: string,
  description?: string,
): Promise<CollectionSummary> {
  requireSupabase();

  const trimmedName = name.trim();
  if (!trimmedName) throw new Error('Collection name is required.');

  const { data, error } = await supabase
    .from('collections')
    .insert({
      user_id: userId,
      name: trimmedName,
      description: description?.trim() || null,
    })
    .select('id, user_id, name, description, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);

  const row = data as DbCollectionRow;
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    itemCount: 0,
    previewImages: [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function updateCollection(
  collectionId: string,
  input: { name?: string; description?: string | null },
): Promise<void> {
  requireSupabase();

  const updates: Record<string, string | null> = {
    updated_at: new Date().toISOString(),
  };

  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) throw new Error('Collection name is required.');
    updates.name = trimmed;
  }

  if (input.description !== undefined) {
    updates.description = input.description?.trim() || null;
  }

  const { error } = await supabase
    .from('collections')
    .update(updates)
    .eq('id', collectionId);

  if (error) throw new Error(error.message);
}

export async function deleteCollection(collectionId: string): Promise<void> {
  requireSupabase();

  const { error } = await supabase.from('collections').delete().eq('id', collectionId);
  if (error) throw new Error(error.message);
}

export async function addProductToCollection(
  collectionId: string,
  productId: string,
): Promise<void> {
  requireSupabase();

  const { error: insertError } = await supabase
    .from('collection_items')
    .insert({ collection_id: collectionId, product_id: productId });

  if (insertError && insertError.code !== '23505') {
    throw new Error(insertError.message);
  }

  const { error: touchError } = await supabase
    .from('collections')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', collectionId);

  if (touchError) throw new Error(touchError.message);
}

export async function removeProductFromCollection(
  collectionId: string,
  productId: string,
): Promise<void> {
  requireSupabase();

  const { error: deleteError } = await supabase
    .from('collection_items')
    .delete()
    .eq('collection_id', collectionId)
    .eq('product_id', productId);

  if (deleteError) throw new Error(deleteError.message);

  const { error: touchError } = await supabase
    .from('collections')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', collectionId);

  if (touchError) throw new Error(touchError.message);
}

export async function fetchCollectionsForProduct(
  userId: string,
  productId: string,
): Promise<Set<string>> {
  requireSupabase();

  const { data, error } = await supabase
    .from('collection_items')
    .select('collection_id, collections!inner(user_id)')
    .eq('product_id', productId);

  if (error) throw new Error(error.message);

  const ids = new Set<string>();
  for (const row of data ?? []) {
    const collections = row.collections as { user_id: string } | { user_id: string }[] | null;
    const ownerId = Array.isArray(collections) ? collections[0]?.user_id : collections?.user_id;
    if (ownerId === userId) {
      ids.add(row.collection_id as string);
    }
  }

  return ids;
}
