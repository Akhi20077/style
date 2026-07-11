export type NotificationType = 'follow';

export interface NotificationActor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  actor: NotificationActor;
  readAt: string | null;
  createdAt: string;
}
