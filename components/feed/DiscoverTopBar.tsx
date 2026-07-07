import { Ionicons } from '@expo/vector-icons';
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
import { countActiveFilters } from '../../lib/filters';
import { Product } from '../../types/feed';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { ProductPrice } from '../product/ProductPrice';
import { FeedFiltersSheet } from './FeedFiltersSheet';
import { FeedFilters, FilterFacets } from '../../types/filters';
import { Image } from 'expo-image';

const SEARCH_BAR_HEIGHT = 40;
const MAX_PANEL_HEIGHT = Dimensions.get('window').height * 0.5;

interface DiscoverTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  filters: FeedFilters;
  onFiltersChange: (filters: FeedFilters) => void;
  filterFacets: FilterFacets;
  searchResults?: Product[];
  searchLoading?: boolean;
  searchError?: string | null;
  onboardingLocked?: boolean;
}

export function DiscoverTopBar({
  searchQuery,
  onSearchChange,
  filters,
  onFiltersChange,
  filterFacets,
  searchResults = [],
  searchLoading = false,
  searchError = null,
  onboardingLocked = false,
}: DiscoverTopBarProps) {
  const insets = useSafeAreaInsets();
  const blurTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = countActiveFilters(filters);

  const trimmed = searchQuery.trim();
  const showSearchPanel = trimmed.length > 0;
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

  const dismissSearch = () => {
    onSearchChange('');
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
            {searchLoading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator color="#7678ED" />
                <Text style={styles.searchHint}>Finding matches...</Text>
              </View>
            ) : null}

            {searchError ? (
              <Text style={styles.errorState}>{searchError}</Text>
            ) : null}

            {!searchLoading && !searchError && searchResults.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>AI matches</Text>
                {searchResults.slice(0, 8).map((product) => (
                  <ProductSearchRow
                    key={product.id}
                    product={product}
                    onPress={dismissSearch}
                  />
                ))}
              </View>
            ) : null}

            {!searchLoading && !searchError && searchResults.length === 0 ? (
              <Text style={styles.emptyState}>
                No visual matches for "{trimmed}". Try a different description.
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
          <Ionicons name="sparkles" size={16} color="#7678ED" />
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder={onboardingLocked ? 'Finish onboarding first' : 'Search blue hoodie...'}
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

function ProductSearchRow({
  product,
  onPress,
}: {
  product: Product;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.resultRow}>
      <Image
        source={{ uri: product.imageUrl }}
        style={styles.productThumb}
        contentFit="cover"
      />
      <View style={styles.resultCopy}>
        <Text style={styles.resultLabel} numberOfLines={1}>
          {product.title}
        </Text>
        <Text style={styles.resultHint} numberOfLines={1}>
          {product.brand}
        </Text>
      </View>
      <ProductPrice price={product.price} compareAtPrice={product.compareAtPrice} variant="inline" />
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
    gap: 8,
  },
  searchHint: {
    fontSize: 13,
    color: '#6B6B6B',
  },
  productThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#1E1E1E',
  },
  emptyState: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#6B6B6B',
  },
  errorState: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#F18701',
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
