import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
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
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { UserSearchRow } from '../search/UserSearchRow';

const SEARCH_BAR_HEIGHT = 40;
const MAX_PANEL_HEIGHT = Dimensions.get('window').height * 0.45;

interface DiscoverTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  onboardingLocked?: boolean;
}

export function DiscoverTopBar({
  searchQuery,
  onSearchChange,
  onboardingLocked = false,
}: DiscoverTopBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { results, followingIds, loading, followLoadingId, toggleFollow } = useUserSearch(
    searchQuery,
    user?.id,
  );

  const trimmed = searchQuery.trim();
  const showPeopleResults = trimmed.length > 0;
  const barTop = insets.top + 6;
  const panelTop = barTop + SEARCH_BAR_HEIGHT + 8;

  const handleFocus = () => {
    if (blurTimeout.current) {
      clearTimeout(blurTimeout.current);
      blurTimeout.current = null;
    }
  };

  const handleBlur = () => {
    blurTimeout.current = setTimeout(() => {
      blurTimeout.current = null;
    }, 150);
  };

  const dismissOverlay = () => {
    onSearchChange('');
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {showPeopleResults ? (
        <Pressable style={styles.scrim} onPress={dismissOverlay} />
      ) : null}

      {showPeopleResults ? (
        <View style={[styles.peoplePanel, { top: panelTop, maxHeight: MAX_PANEL_HEIGHT }]}>
          <Text style={styles.sectionLabel}>People</Text>

          {loading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator color="#7678ED" />
            </View>
          ) : null}

          {!loading && results.length === 0 ? (
            <Text style={styles.emptyText}>No people found for "{trimmed}"</Text>
          ) : null}

          {!loading && results.length > 0 ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {results.map((profile) => (
                <UserSearchRow
                  key={profile.id}
                  profile={profile}
                  isFollowing={followingIds.has(profile.id)}
                  loading={followLoadingId === profile.id}
                  onPress={() => {
                    dismissOverlay();
                    router.push(`/user/${profile.id}`);
                  }}
                  onFollowPress={() => toggleFollow(profile.id)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      <View style={[styles.barRow, { top: barTop }]} pointerEvents="auto">
        <View style={[styles.searchBar, onboardingLocked && styles.locked]}>
          <Ionicons name="search" size={16} color="#6B6B6B" />
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder={onboardingLocked ? 'Finish onboarding first' : 'Search brands, styles, people...'}
            placeholderTextColor="#6B6B6B"
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            editable={!onboardingLocked}
          />
          {searchQuery.length > 0 && !onboardingLocked ? (
            <Pressable onPress={() => onSearchChange('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#6B6B6B" />
            </Pressable>
          ) : null}
        </View>
        {onboardingLocked ? (
          <View style={styles.lockedAvatar} />
        ) : (
          <ProfileAvatarButton />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    elevation: 100,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  peoplePanel: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    overflow: 'hidden',
    zIndex: 2,
  },
  sectionLabel: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  emptyText: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    fontSize: 14,
    color: '#6B6B6B',
  },
  barRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    zIndex: 3,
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
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#F5F5F5',
    paddingVertical: 0,
  },
  locked: {
    opacity: 0.45,
  },
  lockedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(28,28,28,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(42,42,42,0.8)',
    opacity: 0.45,
  },
});
