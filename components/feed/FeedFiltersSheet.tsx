import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  countActiveFilters,
  DEFAULT_FEED_FILTERS,
  matchesPricePreset,
  PRICE_PRESETS,
} from '../../lib/filters';
import { FeedFilters, FilterFacets } from '../../types/filters';

const SEARCH_RESULT_LIMIT = 12;

interface FeedFiltersSheetProps {
  visible: boolean;
  filters: FeedFilters;
  facets: FilterFacets;
  onClose: () => void;
  onChange: (filters: FeedFilters) => void;
}

export function FeedFiltersSheet({
  visible,
  filters,
  facets,
  onClose,
  onChange,
}: FeedFiltersSheetProps) {
  const insets = useSafeAreaInsets();
  const [brandQuery, setBrandQuery] = useState('');
  const [tagQuery, setTagQuery] = useState('');
  const activeCount = countActiveFilters(filters);

  useEffect(() => {
    if (!visible) {
      setBrandQuery('');
      setTagQuery('');
    }
  }, [visible]);

  const brandResults = useMemo(() => {
    const query = brandQuery.trim().toLowerCase();
    if (!query) return [];

    return facets.brands
      .filter((brand) => brand.toLowerCase().includes(query))
      .filter((brand) => !filters.brands.includes(brand))
      .slice(0, SEARCH_RESULT_LIMIT);
  }, [facets.brands, brandQuery, filters.brands]);

  const tagResults = useMemo(() => {
    const query = tagQuery.trim().toLowerCase();
    if (!query) return [];

    return facets.tags
      .filter((tag) => tag.toLowerCase().includes(query))
      .filter((tag) => !filters.tags.includes(tag))
      .slice(0, SEARCH_RESULT_LIMIT);
  }, [facets.tags, tagQuery, filters.tags]);

  const toggleBrand = (brand: string) => {
    const next = filters.brands.includes(brand)
      ? filters.brands.filter((value) => value !== brand)
      : [...filters.brands, brand];
    onChange({ ...filters, brands: next });
    setBrandQuery('');
  };

  const toggleTag = (tag: string) => {
    const next = filters.tags.includes(tag)
      ? filters.tags.filter((value) => value !== tag)
      : [...filters.tags, tag];
    onChange({ ...filters, tags: next });
    setTagQuery('');
  };

  const setPricePreset = (preset: (typeof PRICE_PRESETS)[number]) => {
    onChange({
      ...filters,
      priceMin: preset.min,
      priceMax: preset.max,
    });
  };

  const clearAll = () => {
    onChange(DEFAULT_FEED_FILTERS);
    setBrandQuery('');
    setTagQuery('');
  };

  if (!visible) return null;

  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>Filters</Text>
            {activeCount > 0 ? (
              <Pressable onPress={clearAll} hitSlop={8}>
                <Text style={styles.clearText}>Clear all</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Section title="Price">
              <View style={styles.chipRow}>
                {PRICE_PRESETS.map((preset) => {
                  const selected = matchesPricePreset(filters, preset);
                  return (
                    <Chip
                      key={preset.id}
                      label={preset.label}
                      selected={selected}
                      onPress={() => setPricePreset(preset)}
                    />
                  );
                })}
              </View>
            </Section>

            <Section title="On sale">
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Show sale items only</Text>
                <Switch
                  value={filters.onSaleOnly}
                  onValueChange={(onSaleOnly) => onChange({ ...filters, onSaleOnly })}
                  trackColor={{ false: '#2A2A2A', true: '#7678ED' }}
                  thumbColor="#F5F5F5"
                />
              </View>
            </Section>

            <SearchFilterSection
              title="Brands"
              query={brandQuery}
              onQueryChange={setBrandQuery}
              placeholder="Search brands"
              selected={filters.brands}
              results={brandResults}
              onSelect={toggleBrand}
              onRemove={toggleBrand}
              emptyQueryHint="Type to search brands"
              noResultsHint="No brands match your search"
            />

            <SearchFilterSection
              title="Styles & tags"
              query={tagQuery}
              onQueryChange={setTagQuery}
              placeholder="Search styles and tags"
              selected={filters.tags}
              results={tagResults}
              onSelect={toggleTag}
              onRemove={toggleTag}
              emptyQueryHint="Type to search styles"
              noResultsHint="No styles match your search"
            />
          </ScrollView>

          <Pressable style={styles.doneButton} onPress={onClose}>
            <Text style={styles.doneText}>
              {activeCount > 0 ? `Show results (${activeCount} active)` : 'Done'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function SearchFilterSection({
  title,
  query,
  onQueryChange,
  placeholder,
  selected,
  results,
  onSelect,
  onRemove,
  emptyQueryHint,
  noResultsHint,
}: {
  title: string;
  query: string;
  onQueryChange: (text: string) => void;
  placeholder: string;
  selected: string[];
  results: string[];
  onSelect: (value: string) => void;
  onRemove: (value: string) => void;
  emptyQueryHint: string;
  noResultsHint: string;
}) {
  const trimmed = query.trim();

  return (
    <Section title={title}>
      {selected.length > 0 ? (
        <View style={styles.chipRow}>
          {selected.map((value) => (
            <Chip
              key={value}
              label={value}
              selected
              onPress={() => onRemove(value)}
              removable
            />
          ))}
        </View>
      ) : null}

      <View style={styles.searchField}>
        <Ionicons name="search" size={14} color="#6B6B6B" />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder={placeholder}
          placeholderTextColor="#6B6B6B"
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => onQueryChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color="#6B6B6B" />
          </Pressable>
        ) : null}
      </View>

      {trimmed.length === 0 ? (
        <Text style={styles.emptyHint}>{emptyQueryHint}</Text>
      ) : results.length > 0 ? (
        <View style={styles.resultList}>
          {results.map((value) => (
            <Pressable
              key={value}
              onPress={() => onSelect(value)}
              style={styles.resultRow}
            >
              <Text style={styles.resultText} numberOfLines={1}>
                {value}
              </Text>
              <Ionicons name="add-circle-outline" size={18} color="#7678ED" />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyHint}>{noResultsHint}</Text>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{title}</Text>
      {children}
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
  removable = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  removable?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
      {removable ? (
        <Ionicons name="close" size={12} color="#F5F5F5" style={styles.chipRemoveIcon} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A3A',
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  clearText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7678ED',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 20,
  },
  section: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 8,
    gap: 6,
  },
  chipSelected: {
    borderColor: '#7678ED',
    backgroundColor: 'rgba(118,120,237,0.18)',
  },
  chipText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#C8C8C8',
  },
  chipTextSelected: {
    color: '#F5F5F5',
  },
  chipRemoveIcon: {
    marginLeft: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  toggleLabel: {
    fontSize: 14,
    color: '#F5F5F5',
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#F5F5F5',
    paddingVertical: 0,
  },
  resultList: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#242424',
  },
  resultText: {
    flex: 1,
    fontSize: 14,
    color: '#F5F5F5',
  },
  emptyHint: {
    fontSize: 13,
    color: '#6B6B6B',
  },
  doneButton: {
    marginHorizontal: 20,
    marginTop: 4,
    borderRadius: 14,
    backgroundColor: '#7678ED',
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
