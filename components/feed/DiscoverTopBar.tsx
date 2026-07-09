import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { countActiveFilters } from '../../lib/filters';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { FeedFiltersSheet } from './FeedFiltersSheet';
import { FeedFilters, FilterFacets } from '../../types/filters';

const SEARCH_BAR_HEIGHT = 40;
const PLACEHOLDER_CYCLE_MS = 2800;

const SEARCH_SUGGESTIONS = [
  'graphic tees',
  'blue hoodie',
  'cargo pants',
  'leather jacket',
  'white sneakers',
  'linen shirt',
  'black boots',
  'vintage denim',
];

interface DiscoverTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  filters: FeedFilters;
  onFiltersChange: (filters: FeedFilters) => void;
  filterFacets: FilterFacets;
  searchLoading?: boolean;
  onboardingLocked?: boolean;
  isSimilarMode?: boolean;
  similarLabel?: string;
  onClearDiscoveryMode?: () => void;
}

export function DiscoverTopBar({
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  filterFacets,
  searchLoading = false,
  onboardingLocked = false,
  isSimilarMode = false,
  similarLabel,
  onClearDiscoveryMode,
}: DiscoverTopBarProps) {
  const insets = useSafeAreaInsets();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const activeFilterCount = countActiveFilters(filters);
  const barTop = insets.top + 6;

  const showCyclingPlaceholder =
    !searchQuery && !searchFocused && !onboardingLocked && !isSimilarMode;
  const placeholder = onboardingLocked
    ? 'Finish onboarding first'
    : isSimilarMode
      ? similarLabel ?? 'Similar items'
      : showCyclingPlaceholder
        ? SEARCH_SUGGESTIONS[placeholderIndex]
        : 'Search';

  useEffect(() => {
    if (!showCyclingPlaceholder) return;

    const interval = setInterval(() => {
      setPlaceholderIndex((current) => (current + 1) % SEARCH_SUGGESTIONS.length);
    }, PLACEHOLDER_CYCLE_MS);

    return () => clearInterval(interval);
  }, [showCyclingPlaceholder]);

  const dismissSearch = () => {
    if (isSimilarMode) {
      onClearDiscoveryMode?.();
    } else {
      onSearchChange('');
    }
    setSearchFocused(false);
    Keyboard.dismiss();
  };

  const handleSubmitSearch = () => {
    setSearchFocused(false);
    Keyboard.dismiss();
  };

  return (
    <View style={[styles.root, { top: barTop }]} pointerEvents="box-none">
      <View style={styles.barRow} pointerEvents="auto">
        <Pressable
          onPress={() => setFiltersOpen(true)}
          disabled={onboardingLocked}
          style={[styles.filterButton, onboardingLocked && styles.locked]}
          hitSlop={6}
        >
          <Ionicons
            name={activeFilterCount > 0 ? 'options' : 'options-outline'}
            size={20}
            color={activeFilterCount > 0 ? '#7678ED' : '#F5F5F5'}
          />
          {activeFilterCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </Pressable>

        <View style={[styles.searchBar, onboardingLocked && styles.locked]}>
          <Ionicons name={isSimilarMode ? 'images-outline' : 'sparkles'} size={16} color="#7678ED" />
          <TextInput
            value={isSimilarMode ? (similarLabel ?? 'Similar items') : searchQuery}
            onChangeText={onSearchChange}
            onFocus={() => {
              if (isSimilarMode) {
                dismissSearch();
                return;
              }
              setSearchFocused(true);
            }}
            onBlur={() => setSearchFocused(false)}
            onSubmitEditing={handleSubmitSearch}
            placeholder={placeholder}
            placeholderTextColor="#6B6B6B"
            style={styles.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            editable={!onboardingLocked && !isSimilarMode}
          />
          {searchLoading ? (
            <ActivityIndicator size="small" color="#7678ED" style={styles.searchSpinner} />
          ) : null}
          {(searchQuery.length > 0 || isSimilarMode) && !onboardingLocked && !searchLoading ? (
            <Pressable onPress={dismissSearch} hitSlop={8}>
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

      {filtersOpen && !onboardingLocked ? (
        <FeedFiltersSheet
          visible
          filters={filters}
          facets={filterFacets}
          onClose={() => setFiltersOpen(false)}
          onChange={onFiltersChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 100,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(42,42,42,0.8)',
    backgroundColor: 'rgba(28,28,28,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#7678ED',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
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
  searchSpinner: {
    marginLeft: 6,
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
