import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useProfileData } from '../../hooks/useProfileData';
import { isSupabaseConfigured } from '../../lib/supabase';
import { followUser, unfollowUser } from '../../lib/social';
import { ProfileHeader } from './ProfileHeader';
import { ProfilePostsGrid } from './ProfilePostsGrid';

interface InstagramProfileViewProps {
  userId: string;
  isOwnProfile?: boolean;
}

export function InstagramProfileView({
  userId,
  isOwnProfile = false,
}: InstagramProfileViewProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut, changeAvatar } = useAuth();
  const { profile, stats, posts, isFollowingUser, loading, refreshing, error, refresh } =
    useProfileData(userId, isOwnProfile);

  const [followLoading, setFollowLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const handleFollowPress = useCallback(async () => {
    if (!user || isOwnProfile) return;

    setFollowLoading(true);
    try {
      if (isFollowingUser) {
        await unfollowUser(user.id, userId);
      } else {
        await followUser(user.id, userId);
      }
      await refresh();
    } catch (err) {
      Alert.alert(
        'Could not update follow',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setFollowLoading(false);
    }
  }, [user, isOwnProfile, isFollowingUser, userId, refresh]);

  const handlePickAvatar = useCallback(async () => {
    if (!isOwnProfile || !isSupabaseConfigured) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to choose a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled || !result.assets[0]?.uri) return;

    setAvatarLoading(true);
    const { error: uploadError } = await changeAvatar(result.assets[0].uri);
    setAvatarLoading(false);

    if (uploadError) {
      Alert.alert('Could not update photo', uploadError);
      return;
    }

    await refresh();
  }, [isOwnProfile, changeAvatar, refresh]);

  const openMenu = useCallback(() => {
    const options = ['Edit profile', 'Log out', 'Cancel'];
    const destructiveButtonIndex = 1;
    const cancelButtonIndex = 2;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          destructiveButtonIndex,
          cancelButtonIndex,
        },
        (index) => {
          if (index === 0) router.push('/profile/edit');
          if (index === 1) {
            signOut().then(() => router.replace('/'));
          }
        },
      );
      return;
    }

    Alert.alert('Account', undefined, [
      { text: 'Edit profile', onPress: () => router.push('/profile/edit') },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => signOut().then(() => router.replace('/')),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }, [router, signOut]);

  if (loading && !profile) {
    return (
      <View style={styles.centeredScreen}>
        <ActivityIndicator size="large" color="#7678ED" />
      </View>
    );
  }

  if (error || !profile) {
    return (
      <View style={[styles.centeredScreen, styles.errorScreen]}>
        <Text style={styles.errorText}>{error ?? 'Profile not found'}</Text>
        <Pressable onPress={refresh} style={styles.retryButton}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: '#0A0A0A' }}>
        <View style={styles.topBar}>
          {!isOwnProfile ? (
            <Pressable onPress={() => router.back()} style={styles.topBarSide}>
              <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
            </Pressable>
          ) : (
            <View style={styles.topBarSide} />
          )}

          <View style={styles.topBarCenter}>
            <Text style={styles.username} numberOfLines={1}>
              {profile.username}
            </Text>
            <Ionicons name="chevron-down" size={14} color="#F5F5F5" style={styles.usernameCaret} />
          </View>

          {isOwnProfile ? (
            <Pressable onPress={openMenu} style={styles.topBarSide}>
              <Ionicons name="menu-outline" size={26} color="#F5F5F5" />
            </Pressable>
          ) : (
            <View style={styles.topBarSide} />
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor="#7678ED"
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
      >
        <ProfileHeader
          profile={profile}
          stats={stats}
          isOwnProfile={isOwnProfile}
          isFollowing={isFollowingUser}
          followLoading={followLoading}
          onFollowPress={handleFollowPress}
          onEditPress={() => router.push('/profile/edit')}
          onConnectionsPress={(tab) =>
            router.push(`/connections/${userId}?tab=${tab}`)
          }
          onAvatarPress={isOwnProfile ? handlePickAvatar : undefined}
          avatarLoading={avatarLoading}
        />

        <View style={styles.tabsSection}>
          <View style={styles.tabRow}>
            <View style={[styles.tabItem, styles.tabItemActive]}>
              <Ionicons name="grid-outline" size={22} color="#F5F5F5" />
            </View>
            <View style={[styles.tabItem, styles.tabItemInactive]}>
              <Ionicons name="shirt-outline" size={22} color="#F5F5F5" />
            </View>
            <View style={[styles.tabItem, styles.tabItemInactive]}>
              <Ionicons name="bookmark-outline" size={22} color="#F5F5F5" />
            </View>
          </View>

          <ProfilePostsGrid
            posts={posts}
            emptyLabel={isOwnProfile ? 'No saved items yet' : 'No saved items'}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0A',
  },
  errorScreen: {
    paddingHorizontal: 32,
  },
  errorText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#F5F5F5',
  },
  retryButton: {
    marginTop: 24,
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingHorizontal: 4,
  },
  topBarSide: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  username: {
    maxWidth: '85%',
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  usernameCaret: {
    marginLeft: 4,
    marginTop: 1,
  },
  tabsSection: {
    marginTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2A2A2A',
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabItemActive: {
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  tabItemInactive: {
    opacity: 0.35,
  },
});
