import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useMoodboard } from '../../hooks/useMoodboard';
import { SwipeRefreshFeed } from './SwipeRefreshFeed';

export function VerticalFeed() {
  const {
    board,
    loading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    filters,
    setFilters,
    filterFacets,
    searchResults,
    searchLoading,
    searchError,
    reload,
    refresh,
  } = useMoodboard();

  return (
    <View className="flex-1 bg-style-bg">
      {loading && !board && (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#7678ED" />
          <Text className="mt-4 text-sm text-style-muted">
            {searchQuery.trim() ? 'Searching...' : 'Curating your board...'}
          </Text>
        </View>
      )}

      {!loading && error && !board && (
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

      {board && (
        <SwipeRefreshFeed
          board={board}
          boardIndex={0}
          onRefresh={refresh}
          refreshing={refreshing}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filters={filters}
          onFiltersChange={setFilters}
          filterFacets={filterFacets}
          searchResults={searchResults}
          searchLoading={searchLoading}
          searchError={searchError}
        />
      )}
    </View>
  );
}
