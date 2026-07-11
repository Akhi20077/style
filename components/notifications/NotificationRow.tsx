import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatPostTime } from '../../lib/formatPostTime';
import { AppNotification } from '../../types/notifications';

interface NotificationRowProps {
  notification: AppNotification;
  onPress: () => void;
}

export function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const router = useRouter();
  const unread = !notification.readAt;
  const initial = notification.actor.displayName[0]?.toUpperCase() ?? 'S';

  return (
    <Pressable
      onPress={() => {
        onPress();
        router.push(`/user/${notification.actor.id}` as Href);
      }}
      style={[styles.row, unread && styles.rowUnread]}
    >
      <View style={styles.avatarWrap}>
        {notification.actor.avatarUrl ? (
          <Image
            source={{ uri: notification.actor.avatarUrl }}
            style={styles.avatar}
            contentFit="cover"
          />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        )}
        <View style={styles.iconBadge}>
          <Ionicons name="person-add" size={11} color="#FFFFFF" />
        </View>
      </View>

      <View style={styles.copy}>
        <Text style={styles.message}>
          <Text style={styles.username}>@{notification.actor.username}</Text>
          {' started following you'}
        </Text>
        <Text style={styles.time}>{formatPostTime(notification.createdAt)}</Text>
      </View>

      {unread ? <View style={styles.unreadDot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1F1F1F',
  },
  rowUnread: {
    backgroundColor: 'rgba(118,120,237,0.06)',
  },
  avatarWrap: {
    width: 48,
    height: 48,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1C',
  },
  avatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  iconBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#7678ED',
    borderWidth: 2,
    borderColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#D4D4D4',
  },
  username: {
    fontWeight: '700',
    color: '#F5F5F5',
  },
  time: {
    fontSize: 12,
    color: '#6B6B6B',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#7678ED',
  },
});
