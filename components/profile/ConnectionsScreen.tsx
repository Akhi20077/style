import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { fetchFollowers, fetchFollowing, followUser, unfollowUser } from '../../lib/social';
import { ConnectionUser } from '../../types/social';

function ConnectionRow({
  user,
  loading,
  onPress,
  onFollowPress,
}: {
  user: ConnectionUser;
  loading: boolean;
  onPress: () => void;
  onFollowPress: () => void;
}) {
  const initial = user.displayName[0]?.toUpperCase() ?? 'S';

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 border-b border-style-border px-4 py-3"
    >
      <View className="h-12 w-12 overflow-hidden rounded-full bg-style-elevated">
        {user.avatarUrl ? (
          <Image
            source={{ uri: user.avatarUrl }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Text className="text-base font-bold text-style-text">{initial}</Text>
          </View>
        )}
      </View>

      <View className="flex-1">
        <Text className="text-sm font-semibold text-style-text">{user.username}</Text>
        <Text className="text-sm text-style-muted">{user.displayName}</Text>
      </View>

      <Pressable
        onPress={(event) => {
          event.stopPropagation();
          onFollowPress();
        }}
        disabled={loading}
        className={`min-w-[92px] items-center rounded-lg px-3 py-2 ${
          user.isFollowing ? 'border border-style-border bg-style-bg' : 'bg-style-periwinkle'
        }`}
      >
        {loading ? (
          <ActivityIndicator color={user.isFollowing ? '#F5F5F5' : '#FFFFFF'} size="small" />
        ) : (
          <Text
            className={`text-xs font-semibold ${
              user.isFollowing ? 'text-style-text' : 'text-white'
            }`}
          >
            {user.isFollowing ? 'Following' : 'Follow'}
          </Text>
        )}
      </Pressable>
    </Pressable>
  );
}

export function ConnectionsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();

  const activeTab = tab === 'following' ? 'following' : 'followers';
  const [users, setUsers] = useState<ConnectionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [followLoadingId, setFollowLoadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id || !user) return;

    setLoading(true);
    try {
      const data =
        activeTab === 'following'
          ? await fetchFollowing(id, user.id)
          : await fetchFollowers(id, user.id);
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [id, user, activeTab]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFollowToggle = async (target: ConnectionUser) => {
    if (!user || target.id === user.id) return;

    setFollowLoadingId(target.id);
    try {
      if (target.isFollowing) {
        await unfollowUser(user.id, target.id);
      } else {
        await followUser(user.id, target.id);
      }
      await load();
    } finally {
      setFollowLoadingId(null);
    }
  };

  return (
    <View className="flex-1 bg-style-bg">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center justify-between border-b border-style-border px-4 pb-3"
      >
        <Pressable onPress={() => router.back()} className="h-9 w-9 items-center justify-center">
          <Ionicons name="chevron-back" size={24} color="#F5F5F5" />
        </Pressable>
        <Text className="text-base font-semibold capitalize text-style-text">{activeTab}</Text>
        <View className="h-9 w-9" />
      </View>

      <View className="flex-row border-b border-style-border">
        {(['followers', 'following'] as const).map((item) => (
          <Pressable
            key={item}
            onPress={() => router.replace(`/connections/${id}?tab=${item}`)}
            className={`flex-1 items-center py-3 ${
              activeTab === item ? 'border-b-2 border-style-text' : ''
            }`}
          >
            <Text
              className={`text-sm font-semibold capitalize ${
                activeTab === item ? 'text-style-text' : 'text-style-muted'
              }`}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#7678ED" />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          ListEmptyComponent={
            <View className="items-center px-8 py-16">
              <Text className="text-base text-style-muted">No users yet</Text>
            </View>
          }
          renderItem={({ item }) => (
            <ConnectionRow
              user={item}
              loading={followLoadingId === item.id}
              onPress={() => router.push(`/user/${item.id}`)}
              onFollowPress={() => handleFollowToggle(item)}
            />
          )}
        />
      )}
    </View>
  );
}
