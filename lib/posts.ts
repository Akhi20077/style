import { CreatePostTagInput, FitPostDetail, FitPostFeedItem, FitPostSummary, PostAuthor, PostTag } from '../types/posts';
import { Product } from '../types/feed';
import { mapRowToProduct, normalizeProductRow } from './products';
import { isSupabaseConfigured, supabase } from './supabase';
import { supabaseData } from './supabaseData';
import { fetchPublicProfile } from './profiles';
import { uploadImage } from './uploadImage';

const PRODUCT_SELECT =
  'id, title, price, compare_at_price, image_url, images, source_url, category, tags, variants, options, brands(name)';

interface DbFitPostRow {
  id: string;
  user_id: string;
  image_url: string;
  caption: string | null;
  created_at: string;
  updated_at: string;
}

interface DbFitPostTagRow {
  id: string;
  post_id: string;
  product_id: string | null;
  custom_label: string | null;
  custom_image_url: string | null;
  custom_source_url: string | null;
  position_x: number | null;
  position_y: number | null;
  products?: unknown;
}

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

function mapProductFromJoin(raw: unknown): Product | null {
  const product = Array.isArray(raw) ? raw[0] : raw;
  if (!product || typeof product !== 'object') return null;
  const normalized = normalizeProductRow(product as Record<string, unknown>);
  if (!normalized.image_url && !normalized.images?.length) return null;
  return mapRowToProduct(normalized);
}

function mapTag(row: DbFitPostTagRow): PostTag {
  return {
    id: row.id,
    postId: row.post_id,
    productId: row.product_id,
    product: mapProductFromJoin(row.products),
    customLabel: row.custom_label,
    customImageUrl: row.custom_image_url,
    customSourceUrl: row.custom_source_url,
    positionX: row.position_x,
    positionY: row.position_y,
  };
}

export async function fetchUserFitPosts(userId: string): Promise<FitPostSummary[]> {
  requireSupabase();

  const { data: posts, error } = await supabase
    .from('fit_posts')
    .select('id, user_id, image_url, caption, created_at, updated_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  if (!posts?.length) return [];

  const postIds = posts.map((p) => p.id);

  const { data: tagRows, error: tagError } = await supabase
    .from('fit_post_tags')
    .select('post_id')
    .in('post_id', postIds);

  if (tagError) throw new Error(tagError.message);

  const counts = new Map<string, number>();
  for (const row of tagRows ?? []) {
    const postId = row.post_id as string;
    counts.set(postId, (counts.get(postId) ?? 0) + 1);
  }

  return (posts as DbFitPostRow[]).map((row) => ({
    id: row.id,
    userId: row.user_id,
    imageUrl: row.image_url,
    caption: row.caption,
    tagCount: counts.get(row.id) ?? 0,
    createdAt: row.created_at,
  }));
}

interface DbProfileRow {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

function mapAuthor(profile: DbProfileRow | null, userId: string): PostAuthor {
  return {
    id: userId,
    username: profile?.username ?? 'user',
    displayName: profile?.display_name ?? profile?.username ?? 'Style user',
    avatarUrl: profile?.avatar_url ?? null,
  };
}

async function fetchPostLikeState(
  postId: string,
  viewerId: string | null,
): Promise<{ likeCount: number; likedByViewer: boolean }> {
  const { count, error } = await supabase
    .from('fit_post_likes')
    .select('*', { count: 'exact', head: true })
    .eq('post_id', postId);

  if (error) throw new Error(error.message);

  if (!viewerId) {
    return { likeCount: count ?? 0, likedByViewer: false };
  }

  const { data: liked, error: likedError } = await supabase
    .from('fit_post_likes')
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', viewerId)
    .maybeSingle();

  if (likedError) throw new Error(likedError.message);

  return { likeCount: count ?? 0, likedByViewer: Boolean(liked) };
}

export async function fetchFitPostDetail(
  postId: string,
  viewerId?: string | null,
): Promise<FitPostDetail | null> {
  requireSupabase();

  const { data: post, error } = await supabase
    .from('fit_posts')
    .select('id, user_id, image_url, caption, created_at, updated_at')
    .eq('id', postId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!post) return null;

  const row = post as DbFitPostRow;

  const [tagResult, likeState, profile] = await Promise.all([
    supabase
      .from('fit_post_tags')
      .select(`
        id,
        post_id,
        product_id,
        custom_label,
        custom_image_url,
        custom_source_url,
        position_x,
        position_y,
        products (${PRODUCT_SELECT})
      `)
      .eq('post_id', postId)
      .order('created_at', { ascending: true }),
    fetchPostLikeState(postId, viewerId ?? null),
    fetchPublicProfile(row.user_id),
  ]);

  if (tagResult.error) throw new Error(tagResult.error.message);

  const tags = (tagResult.data as DbFitPostTagRow[] ?? []).map(mapTag);

  return {
    id: row.id,
    userId: row.user_id,
    imageUrl: row.image_url,
    caption: row.caption,
    tagCount: tags.length,
    createdAt: row.created_at,
    author: profile
      ? {
          id: profile.id,
          username: profile.username,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        }
      : mapAuthor(null, row.user_id),
    tags,
    likeCount: likeState.likeCount,
    likedByViewer: likeState.likedByViewer,
  };
}

export async function togglePostLike(
  postId: string,
  userId: string,
  currentlyLiked: boolean,
): Promise<{ likeCount: number; likedByViewer: boolean }> {
  requireSupabase();

  if (currentlyLiked) {
    const { error } = await supabase
      .from('fit_post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase
      .from('fit_post_likes')
      .insert({ post_id: postId, user_id: userId });
    if (error && error.code !== '23505') throw new Error(error.message);
  }

  return fetchPostLikeState(postId, userId);
}

export async function fetchPopularFeedPosts(
  viewerId?: string | null,
  limit = 30,
): Promise<FitPostFeedItem[]> {
  requireSupabase();

  const { data: posts, error } = await supabase
    .from('fit_posts')
    .select('id, user_id, image_url, caption, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(Math.max(limit, 50));

  if (error) throw new Error(error.message);
  if (!posts?.length) return [];

  const rows = posts as DbFitPostRow[];
  const postIds = rows.map((p) => p.id);
  const userIds = [...new Set(rows.map((p) => p.user_id))];

  const [likesResult, tagsResult, profilesResult] = await Promise.all([
    supabase.from('fit_post_likes').select('post_id, user_id').in('post_id', postIds),
    supabase
      .from('fit_post_tags')
      .select(`
        id,
        post_id,
        product_id,
        custom_label,
        custom_image_url,
        custom_source_url,
        position_x,
        position_y,
        products (${PRODUCT_SELECT})
      `)
      .in('post_id', postIds)
      .order('created_at', { ascending: true }),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', userIds),
  ]);

  if (likesResult.error) throw new Error(likesResult.error.message);
  if (tagsResult.error) throw new Error(tagsResult.error.message);
  if (profilesResult.error) throw new Error(profilesResult.error.message);

  const likeCounts = new Map<string, number>();
  const viewerLiked = new Set<string>();

  for (const like of likesResult.data ?? []) {
    const postId = like.post_id as string;
    likeCounts.set(postId, (likeCounts.get(postId) ?? 0) + 1);
    if (viewerId && like.user_id === viewerId) {
      viewerLiked.add(postId);
    }
  }

  const profileMap = new Map<string, DbProfileRow>();
  for (const profile of (profilesResult.data ?? []) as DbProfileRow[]) {
    profileMap.set(profile.id, profile);
  }

  const tagsByPost = new Map<string, PostTag[]>();
  for (const tagRow of (tagsResult.data ?? []) as DbFitPostTagRow[]) {
    const tag = mapTag(tagRow);
    const list = tagsByPost.get(tag.postId) ?? [];
    list.push(tag);
    tagsByPost.set(tag.postId, list);
  }

  const tagCounts = new Map<string, number>();
  for (const [postId, tags] of tagsByPost) {
    tagCounts.set(postId, tags.length);
  }

  const items: FitPostFeedItem[] = rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    imageUrl: row.image_url,
    caption: row.caption,
    tagCount: tagCounts.get(row.id) ?? 0,
    createdAt: row.created_at,
    author: mapAuthor(profileMap.get(row.user_id) ?? null, row.user_id),
    tags: tagsByPost.get(row.id) ?? [],
    likeCount: likeCounts.get(row.id) ?? 0,
    likedByViewer: viewerLiked.has(row.id),
  }));

  items.sort((a, b) => {
    if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return items.slice(0, limit);
}

export async function fetchFriendsFeedPosts(
  viewerId: string,
  limit = 30,
): Promise<FitPostFeedItem[]> {
  requireSupabase();

  const { data: followingRows, error: followingError } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', viewerId);

  if (followingError) throw new Error(followingError.message);

  const followingIds = (followingRows ?? []).map((row) => row.following_id as string);
  if (!followingIds.length) return [];

  const { data: posts, error } = await supabase
    .from('fit_posts')
    .select('id, user_id, image_url, caption, created_at, updated_at')
    .in('user_id', followingIds)
    .order('created_at', { ascending: false })
    .limit(Math.max(limit, 50));

  if (error) throw new Error(error.message);
  if (!posts?.length) return [];

  const rows = posts as DbFitPostRow[];
  const postIds = rows.map((p) => p.id);
  const userIds = [...new Set(rows.map((p) => p.user_id))];

  const [likesResult, tagsResult, profilesResult] = await Promise.all([
    supabase.from('fit_post_likes').select('post_id, user_id').in('post_id', postIds),
    supabase
      .from('fit_post_tags')
      .select(`
        id,
        post_id,
        product_id,
        custom_label,
        custom_image_url,
        custom_source_url,
        position_x,
        position_y,
        products (${PRODUCT_SELECT})
      `)
      .in('post_id', postIds)
      .order('created_at', { ascending: true }),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', userIds),
  ]);

  if (likesResult.error) throw new Error(likesResult.error.message);
  if (tagsResult.error) throw new Error(tagsResult.error.message);
  if (profilesResult.error) throw new Error(profilesResult.error.message);

  const likeCounts = new Map<string, number>();
  const viewerLiked = new Set<string>();

  for (const like of likesResult.data ?? []) {
    const postId = like.post_id as string;
    likeCounts.set(postId, (likeCounts.get(postId) ?? 0) + 1);
    if (like.user_id === viewerId) {
      viewerLiked.add(postId);
    }
  }

  const profileMap = new Map<string, DbProfileRow>();
  for (const profile of (profilesResult.data ?? []) as DbProfileRow[]) {
    profileMap.set(profile.id, profile);
  }

  const tagsByPost = new Map<string, PostTag[]>();
  for (const tagRow of (tagsResult.data ?? []) as DbFitPostTagRow[]) {
    const tag = mapTag(tagRow);
    const list = tagsByPost.get(tag.postId) ?? [];
    list.push(tag);
    tagsByPost.set(tag.postId, list);
  }

  const tagCounts = new Map<string, number>();
  for (const [postId, tags] of tagsByPost) {
    tagCounts.set(postId, tags.length);
  }

  return rows.slice(0, limit).map((row) => ({
    id: row.id,
    userId: row.user_id,
    imageUrl: row.image_url,
    caption: row.caption,
    tagCount: tagCounts.get(row.id) ?? 0,
    createdAt: row.created_at,
    author: mapAuthor(profileMap.get(row.user_id) ?? null, row.user_id),
    tags: tagsByPost.get(row.id) ?? [],
    likeCount: likeCounts.get(row.id) ?? 0,
    likedByViewer: viewerLiked.has(row.id),
  }));
}

export async function searchCatalogProducts(query: string, limit = 12): Promise<Product[]> {
  const trimmed = query.trim();
  if (!trimmed || !isSupabaseConfigured) return [];

  const pattern = `%${trimmed}%`;

  const { data, error } = await supabaseData
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('is_active', true)
    .or(`title.ilike.${pattern},category.ilike.${pattern}`)
    .limit(limit);

  if (error) throw new Error(error.message);

  return (data ?? [])
    .map((row) => mapProductFromJoin(row))
    .filter((p): p is Product => p != null);
}

export async function createFitPost(
  userId: string,
  imageUri: string,
  tags: CreatePostTagInput[],
  caption?: string,
): Promise<FitPostSummary> {
  requireSupabase();

  const imageUrl = await uploadImage(userId, imageUri, 'posts');

  const { data: post, error } = await supabase
    .from('fit_posts')
    .insert({
      user_id: userId,
      image_url: imageUrl,
      caption: caption?.trim() || null,
    })
    .select('id, user_id, image_url, caption, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);

  const row = post as DbFitPostRow;

  if (tags.length) {
    const tagPayload = await Promise.all(
      tags.map(async (tag) => {
        let customImageUrl = tag.customImageUrl ?? null;
        if (customImageUrl && !/^https?:\/\//i.test(customImageUrl)) {
          customImageUrl = await uploadImage(userId, customImageUrl, 'tag-images');
        }

        return {
          post_id: row.id,
          product_id: tag.productId ?? null,
          custom_label: tag.customLabel?.trim() || null,
          custom_image_url: customImageUrl,
          custom_source_url: tag.customSourceUrl?.trim() || null,
          position_x: tag.positionX ?? null,
          position_y: tag.positionY ?? null,
        };
      }),
    );

    const { error: tagError } = await supabase.from('fit_post_tags').insert(tagPayload);
    if (tagError) throw new Error(tagError.message);
  }

  return {
    id: row.id,
    userId: row.user_id,
    imageUrl: row.image_url,
    caption: row.caption,
    tagCount: tags.length,
    createdAt: row.created_at,
  };
}

export async function deleteFitPost(postId: string): Promise<void> {
  requireSupabase();

  const { error } = await supabase.from('fit_posts').delete().eq('id', postId);
  if (error) throw new Error(error.message);
}
