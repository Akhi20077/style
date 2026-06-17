import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { PublicProfile } from '../../types/social';

const AVATAR_SIZE = 44;

interface UserSearchRowProps {
  profile: PublicProfile;
  isFollowing: boolean;
  loading: boolean;
  onPress: () => void;
  onFollowPress: () => void;
}

export function UserSearchRow({
  profile,
  isFollowing,
  loading,
  onPress,
  onFollowPress,
}: UserSearchRowProps) {
  const initial = profile.displayName[0]?.toUpperCase() ?? 'S';

  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={styles.avatar}>
        {profile.avatarUrl ? (
          <Image
            source={{ uri: profile.avatarUrl }}
            style={styles.avatarImage}
            contentFit="cover"
          />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        )}
      </View>

      <View style={styles.info}>
        <Text style={styles.username}>{profile.username}</Text>
        <Text style={styles.displayName}>{profile.displayName}</Text>
      </View>

      <Pressable
        onPress={(event) => {
          event.stopPropagation();
          onFollowPress();
        }}
        disabled={loading}
        style={[
          styles.followButton,
          isFollowing ? styles.followingButton : styles.followButtonActive,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={isFollowing ? '#F5F5F5' : '#FFFFFF'} size="small" />
        ) : (
          <Text style={[styles.followText, isFollowing && styles.followingText]}>
            {isFollowing ? 'Following' : 'Follow'}
          </Text>
        )}
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    backgroundColor: '#1C1C1C',
  },
  avatarImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarFallback: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#141414',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  info: {
    flex: 1,
  },
  username: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  displayName: {
    marginTop: 2,
    fontSize: 13,
    color: '#6B6B6B',
  },
  followButton: {
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  followButtonActive: {
    backgroundColor: '#7678ED',
  },
  followingButton: {
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#0A0A0A',
  },
  followText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  followingText: {
    color: '#F5F5F5',
  },
});
