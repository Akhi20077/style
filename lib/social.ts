import { ConnectionUser } from '../types/social';
import { isSupabaseConfigured, supabase } from './supabase';

interface DbProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

function mapProfile(row: DbProfile): Omit<ConnectionUser, 'isFollowing'> {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.username,
    avatarUrl: row.avatar_url,
  };
}

async function fetchProfilesByIds(ids: string[]): Promise<Omit<ConnectionUser, 'isFollowing'>[]> {
  if (!ids.length) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', ids);

  if (error) {
    throw new Error(error.message);
  }

  const profileMap = new Map(
    (data as DbProfile[]).map((row) => [row.id, mapProfile(row)]),
  );

  return ids
    .map((id) => profileMap.get(id))
    .filter((profile): profile is Omit<ConnectionUser, 'isFollowing'> => Boolean(profile));
}

async function attachFollowingState(
  profiles: Omit<ConnectionUser, 'isFollowing'>[],
  currentUserId: string,
): Promise<ConnectionUser[]> {
  const followingIds = await getFollowingIds(
    currentUserId,
    profiles.map((profile) => profile.id),
  );

  return profiles.map((profile) => ({
    ...profile,
    isFollowing: followingIds.has(profile.id),
  }));
}

export async function isFollowing(
  followerId: string,
  followingId: string,
): Promise<boolean> {
  requireSupabase();

  const { data, error } = await supabase
    .from('follows')
    .select('id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

export async function followUser(
  followerId: string,
  followingId: string,
): Promise<void> {
  requireSupabase();

  const { error } = await supabase.from('follows').insert({
    follower_id: followerId,
    following_id: followingId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function unfollowUser(
  followerId: string,
  followingId: string,
): Promise<void> {
  requireSupabase();

  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchFollowers(
  userId: string,
  currentUserId: string,
): Promise<ConnectionUser[]> {
  requireSupabase();

  const { data, error } = await supabase
    .from('follows')
    .select('follower_id, created_at')
    .eq('following_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const ids = (data ?? []).map((row) => row.follower_id as string);
  const profiles = await fetchProfilesByIds(ids);
  return attachFollowingState(profiles, currentUserId);
}

export async function fetchFollowing(
  userId: string,
  currentUserId: string,
): Promise<ConnectionUser[]> {
  requireSupabase();

  const { data, error } = await supabase
    .from('follows')
    .select('following_id, created_at')
    .eq('follower_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const ids = (data ?? []).map((row) => row.following_id as string);
  const profiles = await fetchProfilesByIds(ids);
  return attachFollowingState(profiles, currentUserId);
}

export async function getFollowingIds(
  followerId: string,
  userIds: string[],
): Promise<Set<string>> {
  requireSupabase();

  if (!userIds.length) return new Set();

  const { data, error } = await supabase
    .from('follows')
    .select('following_id')
    .eq('follower_id', followerId)
    .in('following_id', userIds);

  if (error) {
    throw new Error(error.message);
  }

  return new Set((data ?? []).map((row) => row.following_id as string));
}
