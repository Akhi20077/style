import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { UserSearchRow } from '../search/UserSearchRow';

interface PostsFeedTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  onUserPress: (userId: string) => void;
}

export function PostsFeedTopBar({ searchQuery, onSearchChange, onUserPress }: PostsFeedTopBarProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 8 }]}>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color="#6B6B6B" style={styles.searchIcon} />
        <TextInput
          value={searchQuery}
          onChangeText={onSearchChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder="Search people or captions"
          placeholderTextColor="#6B6B6B"
          style={styles.input}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 ? (
          <Pressable onPress={() => onSearchChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#6B6B6B" />
          </Pressable>
        ) : null}
      </View>

      {showPanel ? (
        <View style={styles.panel}>
          {loading ? (
            <View style={styles.panelState}>
              <ActivityIndicator size="small" color="#7678ED" />
            </View>
          ) : results.length === 0 ? (
            <View style={styles.panelState}>
              <Text style={styles.emptyText}>No people found</Text>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              {results.map((profile) => (
                <UserSearchRow
                  key={profile.id}
                  profile={profile}
                  isFollowing={followingIds.has(profile.id)}
                  loading={followLoadingId === profile.id}
                  onPress={() => onUserPress(profile.id)}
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
  wrap: {
    backgroundColor: '#0A0A0A',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    zIndex: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 10,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchIcon: {
    marginRight: 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#F5F5F5',
    paddingVertical: 0,
  },
  panel: {
    maxHeight: 280,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2A2A2A',
    backgroundColor: '#0A0A0A',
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
