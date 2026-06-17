import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ProfileStats, PublicProfile } from '../../types/social';

const AVATAR_SIZE = 86;

interface ProfileHeaderProps {
  profile: PublicProfile;
  stats: ProfileStats;
  isOwnProfile: boolean;
  isFollowing: boolean;
  followLoading: boolean;
  onFollowPress: () => void;
  onEditPress: () => void;
  onConnectionsPress: (tab: 'followers' | 'following') => void;
  onAvatarPress?: () => void;
  avatarLoading?: boolean;
}

function StatColumn({
  value,
  label,
  onPress,
}: {
  value: number;
  label: string;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.statColumn}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  if (!onPress) {
    return content;
  }

  return <Pressable onPress={onPress}>{content}</Pressable>;
}

export function ProfileHeader({
  profile,
  stats,
  isOwnProfile,
  isFollowing,
  followLoading,
  onFollowPress,
  onEditPress,
  onConnectionsPress,
  onAvatarPress,
  avatarLoading,
}: ProfileHeaderProps) {
  const initial = profile.displayName[0]?.toUpperCase() ?? 'S';

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onAvatarPress}
          disabled={!onAvatarPress || avatarLoading}
          style={styles.avatarPressable}
        >
          <View style={styles.avatarRing}>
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
            {avatarLoading ? (
              <View style={styles.avatarLoading}>
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.statsRow}>
          <StatColumn value={stats.savedCount} label="saved" />
          <StatColumn
            value={stats.followersCount}
            label="followers"
            onPress={() => onConnectionsPress('followers')}
          />
          <StatColumn
            value={stats.followingCount}
            label="following"
            onPress={() => onConnectionsPress('following')}
          />
        </View>
      </View>

      <View style={styles.metaSection}>
        <Text style={styles.displayName}>{profile.displayName}</Text>
        {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
      </View>

      {profile.personalTags.length > 0 ? (
        <View style={styles.tagsRow}>
          {profile.personalTags.map((tag) => (
            <View key={tag} style={styles.tagChip}>
              <Text style={styles.tagText}>#{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        {isOwnProfile ? (
          <>
            <Pressable onPress={onEditPress} style={styles.editButton}>
              <Text style={styles.editButtonText}>Edit profile</Text>
            </Pressable>
            <Pressable style={styles.iconButton}>
              <Ionicons name="person-add-outline" size={18} color="#F5F5F5" />
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={onFollowPress}
            disabled={followLoading}
            style={[
              styles.followButton,
              isFollowing ? styles.followingButton : styles.followButtonActive,
            ]}
          >
            {followLoading ? (
              <ActivityIndicator color={isFollowing ? '#F5F5F5' : '#FFFFFF'} />
            ) : (
              <Text style={[styles.followText, isFollowing && styles.followingText]}>
                {isFollowing ? 'Following' : 'Follow'}
              </Text>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarPressable: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2A2A2A',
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
    fontSize: 32,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  avatarLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginLeft: 20,
  },
  statColumn: {
    alignItems: 'center',
    minWidth: 64,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  statLabel: {
    marginTop: 2,
    fontSize: 12,
    color: '#6B6B6B',
  },
  metaSection: {
    marginTop: 12,
  },
  displayName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  bio: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: '#F5F5F5',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#7678ED',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  editButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
    paddingVertical: 8,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  followButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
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
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  followingText: {
    color: '#F5F5F5',
  },
});
