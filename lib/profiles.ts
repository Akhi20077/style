import { User } from '@supabase/supabase-js';
import { PublicProfile, ProfileStats } from '../types/social';
import { isSupabaseConfigured, supabase } from './supabase';

interface DbProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  personal_tags: string[] | null;
}

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

function mapProfile(row: DbProfile): PublicProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.username,
    bio: row.bio ?? '',
    avatarUrl: row.avatar_url,
    personalTags: row.personal_tags ?? [],
  };
}

function buildUsernameSeed(user: User): string {
  const emailBase = user.email?.split('@')[0] ?? 'user';
  const cleaned = emailBase.replace(/[^a-zA-Z0-9_]/gi, '').toLowerCase() || 'user';
  return `${cleaned}_${user.id.replace(/-/g, '').slice(0, 6)}`;
}

export async function ensureCurrentUserProfile(user: User): Promise<PublicProfile> {
  requireSupabase();

  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url, personal_tags')
    .eq('id', user.id)
    .maybeSingle();

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  if (existing) {
    const mapped = mapProfile(existing as DbProfile);
    const authAvatar =
      typeof user.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url
        : null;

    return {
      ...mapped,
      avatarUrl: mapped.avatarUrl ?? authAvatar,
    };
  }

  const displayName =
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    user.email?.split('@')[0] ??
    'Style user';

  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      username: buildUsernameSeed(user),
      display_name: displayName,
      avatar_url: user.user_metadata?.avatar_url ?? null,
      personal_tags: [],
    })
    .select('id, username, display_name, bio, avatar_url, personal_tags')
    .single();

  if (insertError) {
    throw new Error(insertError.message);
  }

  return mapProfile(created as DbProfile);
}

export async function fetchPublicProfile(userId: string): Promise<PublicProfile | null> {
  requireSupabase();

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url, personal_tags')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? mapProfile(data as DbProfile) : null;
}

export async function fetchProfileStats(userId: string): Promise<ProfileStats> {
  requireSupabase();

  const [savedResult, followersResult, followingResult] = await Promise.all([
    supabase
      .from('saved_items')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', userId),
    supabase
      .from('follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', userId),
  ]);

  if (savedResult.error) throw new Error(savedResult.error.message);
  if (followersResult.error) throw new Error(followersResult.error.message);
  if (followingResult.error) throw new Error(followingResult.error.message);

  return {
    savedCount: savedResult.count ?? 0,
    followersCount: followersResult.count ?? 0,
    followingCount: followingResult.count ?? 0,
  };
}

export async function searchProfiles(
  query: string,
  currentUserId: string,
): Promise<PublicProfile[]> {
  requireSupabase();

  const trimmed = query.trim();
  if (!trimmed) return [];

  const pattern = `%${trimmed}%`;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url, personal_tags')
    .or(`username.ilike.${pattern},display_name.ilike.${pattern}`)
    .neq('id', currentUserId)
    .limit(25);

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbProfile[]).map(mapProfile);
}

export async function updatePublicProfile(input: {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  personalTags: string[];
  avatarUrl?: string | null;
}): Promise<PublicProfile> {
  requireSupabase();

  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const bio = input.bio.trim();
  const personalTags = input.personalTags
    .map((tag) => tag.trim())
    .filter(Boolean);

  if (!username) {
    throw new Error('Username is required.');
  }

  if (!/^[a-z0-9_]+$/.test(username)) {
    throw new Error('Username can only contain letters, numbers, and underscores.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      username,
      display_name: displayName,
      bio,
      personal_tags: personalTags,
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.userId)
    .select('id, username, display_name, bio, avatar_url, personal_tags')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await supabase.auth.updateUser({
    data: {
      full_name: displayName,
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
    },
  });

  return mapProfile(data as DbProfile);
}
