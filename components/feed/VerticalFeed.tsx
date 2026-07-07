import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useMoodboard } from '../../hooks/useMoodboard';
import { DiscoverTopBar } from './DiscoverTopBar';
import { SwipeRefreshFeed } from './SwipeRefreshFeed';

export function VerticalFeed() {
  const {
    board,
    loading,
    searchLoading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    filterFacets,
    isSearchMode,
    reload,
    refresh,
  } = useMoodboard();

  const hasSearchQuery = searchQuery.trim().length > 0;
  const showFeed = Boolean(board);
  const showFeedError = !loading && Boolean(error) && !board && !hasSearchQuery;

  return (
    <View className="flex-1 bg-style-bg">
      {hasSearchQuery && !board && (
        <DiscoverTopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filters={filters}
          onFiltersChange={setFilters}
          filterFacets={filterFacets}
          searchLoading={searchLoading}
        />
      )}

      {loading && !board && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#7678ED" />
          <Text className="mt-4 text-sm text-style-muted">
            {searchQuery.trim() ? 'Searching...' : 'Curating your board...'}
          </Text>
        </View>
      )}

      {showFeedError && (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-center text-base text-style-text">{error}</Text>
          <Pressable
            onPress={reload}
            className="mt-6 rounded-full bg-style-periwinkle px-6 py-3"
          >
            <Text className="text-sm font-semibold text-white">Try again</Text>
          </Pressable>
        </View>
      )}

      {showFeed && (
        <SwipeRefreshFeed
          board={board!}
          boardIndex={0}
          onRefresh={refresh}
          refreshing={refreshing}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filters={filters}
          onFiltersChange={setFilters}
          filterFacets={filterFacets}
          searchLoading={searchLoading}
          isSearchMode={isSearchMode}
        />
      )}
    </View>
  );
}
