import { Dimensions, FlatList, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDiscoverFeed } from '../../hooks/useDiscoverFeed';
import { Product } from '../../types/feed';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { DiscoverSearchBar } from './DiscoverSearchBar';
import { GridProductTile } from './GridProductTile';

const NUM_COLUMNS = 3;
const GAP = 1;
const HORIZONTAL_PADDING = 0;
const SCREEN_WIDTH = Dimensions.get('window').width;
const TILE_SIZE =
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

export function DiscoverGrid() {
  const insets = useSafeAreaInsets();
  const {
    products,
    loading,
    refreshing,
    error,
    searchQuery,
    setSearchQuery,
    refresh,
  } = useDiscoverFeed();

  const renderItem = ({ item }: { item: Product }) => (
    <GridProductTile product={item} size={TILE_SIZE} />
  );

  if (loading && products.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-style-bg">
        <Text className="text-style-muted">Loading...</Text>
      </View>
    );
  }

  if (error && products.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-style-bg px-8">
        <Text className="text-center text-style-text">{error}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-style-bg">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center gap-3 px-3 pb-3"
      >
        <DiscoverSearchBar value={searchQuery} onChangeText={setSearchQuery} />
        <ProfileAvatarButton size={38} />
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        numColumns={NUM_COLUMNS}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{
          gap: GAP,
          paddingBottom: insets.bottom + 100,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor="#7678ED"
            colors={['#7678ED']}
          />
        }
        ListEmptyComponent={
          <View className="items-center px-8 py-20">
            <Text className="text-center text-base text-style-text">No results</Text>
            <Text className="mt-2 text-center text-sm text-style-muted">
              Try a different search term
            </Text>
          </View>
        }
      />
    </View>
  );
}
