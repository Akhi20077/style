import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useUserSearch } from '../../hooks/useUserSearch';
import { SwipeFeedTab } from '../../hooks/useSwipeFeed';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { InboxButton } from '../notifications/InboxButton';
import { UserSearchRow } from '../search/UserSearchRow';

const SEARCH_BAR_HEIGHT = 40;

interface SwipeFeedHeaderProps {
  activeTab: SwipeFeedTab;
  onTabChange: (tab: SwipeFeedTab) => void;
}

export function SwipeFeedHeader({ activeTab, onTabChange }: SwipeFeedHeaderProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const trimmed = searchQuery.trim();
  const showPanel = focused && trimmed.length > 0;

  const { results, followingIds, loading, followLoadingId, toggleFollow } = useUserSearch(
    searchQuery,
    user?.id,
  );

  const handleBlur = () => {
    blurTimeout.current = setTimeout(() => setFocused(false), 150);
  };

  const handleFocus = () => {
    if (blurTimeout.current) {
      clearTimeout(blurTimeout.current);
      blurTimeout.current = null;
    }
    setFocused(true);
  };

  const dismissSearch = () => {
    setSearchQuery('');
    setFocused(false);
    Keyboard.dismiss();
  };

  return (
    <View style={[styles.root, { top: insets.top + 6 }]} pointerEvents="box-none">
      <View style={styles.barRow} pointerEvents="auto">
        <View style={styles.tabPill}>
          <Pressable
            onPress={() => onTabChange('friends')}
            style={[styles.tab, activeTab === 'friends' && styles.tabActive]}
            accessibilityLabel="Friends feed"
            accessibilityRole="button"
          >
            <Ionicons
              name={activeTab === 'friends' ? 'people' : 'people-outline'}
              size={20}
              color={activeTab === 'friends' ? '#F5F5F5' : '#6B6B6B'}
            />
          </Pressable>
          <Pressable
            onPress={() => onTabChange('forYou')}
            style={[styles.tab, activeTab === 'forYou' && styles.tabActive]}
            accessibilityLabel="For You feed"
            accessibilityRole="button"
          >
            <Ionicons
              name={activeTab === 'forYou' ? 'flame' : 'flame-outline'}
              size={20}
              color={activeTab === 'forYou' ? '#F5F5F5' : '#6B6B6B'}
            />
          </Pressable>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#7678ED" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder="Search profiles"
            placeholderTextColor="#6B6B6B"
            style={styles.searchInput}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {loading ? (
            <ActivityIndicator size="small" color="#7678ED" style={styles.searchSpinner} />
          ) : null}
          {searchQuery.length > 0 ? (
            <Pressable onPress={dismissSearch} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#6B6B6B" />
            </Pressable>
          ) : null}
        </View>

        <InboxButton />
        <ProfileAvatarButton />
      </View>

      {showPanel ? (
        <View style={styles.panel} pointerEvents="auto">
          {!user ? (
            <View style={styles.panelState}>
              <Text style={styles.emptyText}>Sign in to search profiles</Text>
            </View>
          ) : loading ? (
            <View style={styles.panelState}>
              <ActivityIndicator size="small" color="#7678ED" />
            </View>
          ) : results.length === 0 ? (
            <View style={styles.panelState}>
              <Text style={styles.emptyText}>No profiles found</Text>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              {results.map((profile) => (
                <UserSearchRow
                  key={profile.id}
                  profile={profile}
                  isFollowing={followingIds.has(profile.id)}
                  loading={followLoadingId === profile.id}
                  onPress={() => {
                    dismissSearch();
                    router.push(`/user/${profile.id}` as Href);
                  }}
                  onFollowPress={() => void toggleFollow(profile.id)}
                />
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 50,
    gap: 8,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  tabPill: {
    flexDirection: 'row',
    height: SEARCH_BAR_HEIGHT,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(42,42,42,0.8)',
    backgroundColor: 'rgba(28,28,28,0.95)',
    padding: 3,
    gap: 2,
  },
  tab: {
    width: 34,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  tabActive: {
    backgroundColor: 'rgba(118,120,237,0.22)',
  },
  searchBar: {
    flex: 1,
    height: SEARCH_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(42,42,42,0.8)',
    backgroundColor: 'rgba(28,28,28,0.95)',
    paddingHorizontal: 12,
    minWidth: 0,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#F5F5F5',
    paddingVertical: 0,
    minWidth: 0,
  },
  searchSpinner: {
    marginLeft: 6,
  },
  panel: {
    marginHorizontal: 12,
    maxHeight: 280,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(10,10,10,0.96)',
    overflow: 'hidden',
  },
  panelState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  emptyText: {
    fontSize: 14,
    color: '#6B6B6B',
  },
});
