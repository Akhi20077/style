import { AppNotification, NotificationActor } from '../types/notifications';
import { isSupabaseConfigured, supabase } from './supabase';

interface DbProfileRow {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface DbNotificationRow {
  id: string;
  type: string;
  read_at: string | null;
  created_at: string;
  actor: DbProfileRow | DbProfileRow[] | null;
}

interface DbFollowRow {
  id: string;
  follower_id: string;
  created_at: string;
}

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

function mapActor(raw: DbNotificationRow['actor']): NotificationActor {
  const profile = Array.isArray(raw) ? raw[0] : raw;
  return {
    id: profile?.id ?? '',
    username: profile?.username ?? 'user',
    displayName: profile?.display_name ?? profile?.username ?? 'Style user',
    avatarUrl: profile?.avatar_url ?? null,
  };
}

function mapNotification(row: DbNotificationRow): AppNotification | null {
  const actor = mapActor(row.actor);
  if (!actor.id) return null;

  return {
    id: row.id,
    type: 'follow',
    actor,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

async function fetchProfilesByIds(ids: string[]): Promise<Map<string, DbProfileRow>> {
  if (!ids.length) return new Map();

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', ids);

  if (error) throw new Error(error.message);

  return new Map((data as DbProfileRow[]).map((row) => [row.id, row]));
}

async function fetchFollowNotificationsFallback(
  userId: string,
  limit = 50,
): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('follows')
    .select('id, follower_id, created_at')
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as DbFollowRow[];
  const profileMap = await fetchProfilesByIds(rows.map((row) => row.follower_id));

  return rows.flatMap((row) => {
    const profile = profileMap.get(row.follower_id);
    if (!profile) return [];

    return [
      {
        id: row.id,
        type: 'follow' as const,
        actor: mapActor(profile),
        readAt: null,
        createdAt: row.created_at,
      },
    ];
  });
}

function isMissingNotificationsTable(message: string) {
  return /notifications|relation|does not exist|schema cache/i.test(message);
}

export async function fetchNotifications(
  userId: string,
  limit = 50,
): Promise<AppNotification[]> {
  requireSupabase();

  const { data, error } = await supabase
    .from('notifications')
    .select(`
      id,
      type,
      read_at,
      created_at,
      actor:profiles!notifications_actor_id_fkey (
        id,
        username,
        display_name,
        avatar_url
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    if (isMissingNotificationsTable(error.message)) {
      return fetchFollowNotificationsFallback(userId, limit);
    }
    throw new Error(error.message);
  }

  return (data as DbNotificationRow[])
    .map(mapNotification)
    .filter((item): item is AppNotification => item != null);
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  requireSupabase();

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) {
    if (isMissingNotificationsTable(error.message)) {
      const items = await fetchFollowNotificationsFallback(userId, 100);
      return items.length;
    }
    throw new Error(error.message);
  }

  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  requireSupabase();

  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .is('read_at', null);

  if (error) {
    throw new Error(error.message);
  }
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  requireSupabase();

  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);

  if (error) {
    throw new Error(error.message);
  }
}
