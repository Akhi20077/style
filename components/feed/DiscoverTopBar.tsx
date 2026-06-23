import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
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
import { countActiveFilters, searchFacetMatches } from '../../lib/filters';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { UserSearchRow } from '../search/UserSearchRow';
import { FeedFiltersSheet } from './FeedFiltersSheet';
import { FeedFilters, FilterFacets } from '../../types/filters';

const SEARCH_BAR_HEIGHT = 40;
const MAX_PANEL_HEIGHT = Dimensions.get('window').height * 0.5;

interface DiscoverTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  filters: FeedFilters;
  onFiltersChange: (filters: FeedFilters) => void;
  filterFacets: FilterFacets;
  onboardingLocked?: boolean;
}

export function DiscoverTopBar({
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  filterFacets,
  onboardingLocked = false,
}: DiscoverTopBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = countActiveFilters(filters);

  const { results: peopleResults, followingIds, loading: peopleLoading, followLoadingId, toggleFollow } =
    useUserSearch(searchQuery, user?.id);

  const trimmed = searchQuery.trim();
  const showSearchPanel = trimmed.length > 0;
  const barTop = insets.top + 6;
  const panelTop = barTop + SEARCH_BAR_HEIGHT + 8;

  const brandMatches = useMemo(
    () => searchFacetMatches(filterFacets.brands, trimmed, filters.brands),
    [filterFacets.brands, trimmed, filters.brands],
  );

  const tagMatches = useMemo(
    () => searchFacetMatches(filterFacets.tags, trimmed, filters.tags),
    [filterFacets.tags, trimmed, filters.tags],
  );

  const hasCatalogResults = brandMatches.length > 0 || tagMatches.length > 0;
  const hasPeopleResults = peopleResults.length > 0;
  const showEmptyState =
    showSearchPanel && !peopleLoading && !hasCatalogResults && !hasPeopleResults;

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

  const dismissSearch = () => {
    onSearchChange('');
  };

  const selectBrand = (brand: string) => {
    if (!filters.brands.includes(brand)) {
      onFiltersChange({ ...filters, brands: [...filters.brands, brand] });
    }
    dismissSearch();
  };

  const selectTag = (tag: string) => {
    if (!filters.tags.includes(tag)) {
      onFiltersChange({ ...filters, tags: [...filters.tags, tag] });
    }
    dismissSearch();
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {showSearchPanel ? (
        <Pressable style={styles.scrim} onPress={dismissSearch} />
      ) : null}

      {showSearchPanel ? (
        <View style={[styles.searchPanel, { top: panelTop, maxHeight: MAX_PANEL_HEIGHT }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {brandMatches.length > 0 ? (
              <SearchSection title="Brands">
                {brandMatches.map((brand) => (
                  <SearchResultRow
                    key={`brand-${brand}`}
                    icon="shirt-outline"
                    label={brand}
                    hint="Filter by brand"
                    onPress={() => selectBrand(brand)}
                  />
                ))}
              </SearchSection>
            ) : null}

            {tagMatches.length > 0 ? (
              <SearchSection title="Styles & tags">
                {tagMatches.map((tag) => (
                  <SearchResultRow
                    key={`tag-${tag}`}
                    icon="pricetag-outline"
                    label={tag}
                    hint="Filter by style"
                    onPress={() => selectTag(tag)}
                  />
                ))}
              </SearchSection>
            ) : null}

            <SearchSection title="People">
              {peopleLoading ? (
                <View style={styles.loadingState}>
                  <ActivityIndicator color="#7678ED" />
                </View>
              ) : null}

              {!peopleLoading && hasPeopleResults
                ? peopleResults.map((profile) => (
                    <UserSearchRow
                      key={profile.id}
                      profile={profile}
                      isFollowing={followingIds.has(profile.id)}
                      loading={followLoadingId === profile.id}
                      onPress={() => {
                        dismissSearch();
                        router.push(`/user/${profile.id}`);
                      }}
                      onFollowPress={() => toggleFollow(profile.id)}
                    />
                  ))
                : null}

              {!peopleLoading && !hasPeopleResults ? (
                <Text style={styles.emptyText}>No people found for "{trimmed}"</Text>
              ) : null}
            </SearchSection>

            {showEmptyState ? (
              <Text style={styles.emptyState}>
                No brands or styles match "{trimmed}". The board below still filters by your
                search text.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}

      <View style={[styles.barRow, { top: barTop }]} pointerEvents="auto">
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

function SearchSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{title}</Text>
      {children}
    </View>
  );
}

function SearchResultRow({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.resultRow}>
      <View style={styles.resultIcon}>
        <Ionicons name={icon} size={16} color="#7678ED" />
      </View>
      <View style={styles.resultCopy}>
        <Text style={styles.resultLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.resultHint}>{hint}</Text>
      </View>
      <Ionicons name="add-circle-outline" size={18} color="#7678ED" />
    </Pressable>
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
  searchPanel: {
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
  section: {
    paddingBottom: 4,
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
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1E1E',
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(118,120,237,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCopy: {
    flex: 1,
    gap: 2,
  },
  resultLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#F5F5F5',
  },
  resultHint: {
    fontSize: 12,
    color: '#6B6B6B',
  },
  loadingState: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  emptyText: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    fontSize: 14,
    color: '#6B6B6B',
  },
  emptyState: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#6B6B6B',
  },
  barRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    zIndex: 3,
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
