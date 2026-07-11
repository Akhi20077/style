import { useCallback, useEffect, useState } from 'react';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/notifications';
import { AppNotification } from '../types/notifications';

export function useNotifications(userId: string | undefined) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const [items, count] = await Promise.all([
        fetchNotifications(userId),
        fetchUnreadNotificationCount(userId),
      ]);
      setNotifications(items);
      setUnreadCount(count);
      setError(null);
    } catch (err) {
      setNotifications([]);
      setUnreadCount(0);
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshUnreadCount = useCallback(async () => {
    if (!userId) {
      setUnreadCount(0);
      return;
    }

    try {
      const count = await fetchUnreadNotificationCount(userId);
      setUnreadCount(count);
    } catch {
      setUnreadCount(0);
    }
  }, [userId]);

  const readNotification = useCallback(async (notificationId: string) => {
    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    );
    setUnreadCount((current) => Math.max(current - 1, 0));

    try {
      await markNotificationRead(notificationId);
    } catch {
      await load();
    }
  }, [load]);

  const readAll = useCallback(async () => {
    if (!userId) return;

    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
    setUnreadCount(0);

    try {
      await markAllNotificationsRead(userId);
    } catch {
      await load();
    }
  }, [load, userId]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    reload: load,
    refreshUnreadCount,
    readNotification,
    readAll,
  };
}
