import { Ionicons } from '@expo/vector-icons';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { useSaved } from '../../contexts/SavedContext';
import { Product } from '../../types/feed';
import { SavedProductCard } from './SavedProductCard';

const GAP = 12;
const NUM_COLUMNS = 2;
const HORIZONTAL_PADDING = 16;

export function SavedGrid({ onLongPressProduct }: { onLongPressProduct?: (product: Product) => void }) {
  const insets = useSafeAreaInsets();
  const { savedProducts, loading, toggleSave } = useSaved();

  return (
    <View className="flex-1 bg-style-bg">
      <View
        style={{ paddingTop: insets.top + 16 }}
        className="flex-row items-start justify-between px-4 pb-5"
      >
        <View className="flex-1 pr-3">
          <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-style-muted">
            Your collection
          </Text>
          <Text className="mt-1 text-[28px] font-bold tracking-tight text-style-text">Saved</Text>
          <Text className="mt-1 text-sm text-style-muted">
            {savedProducts.length} {savedProducts.length === 1 ? 'piece' : 'pieces'}
          </Text>
        </View>
        <ProfileAvatarButton />
      </View>

      {loading && (
        <View className="flex-1 items-center justify-center">
          <Text className="text-style-muted">Loading saved items...</Text>
        </View>
      )}

      {!loading && savedProducts.length === 0 && (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-center text-lg font-medium text-style-text">
            Nothing saved yet
          </Text>
          <Text className="mt-2 text-center text-sm leading-5 text-style-muted">
            Tap any product on Discover to build your collection.
          </Text>
        </View>
      )}

      {!loading && savedProducts.length > 0 && (
        <FlatList
          data={savedProducts}
          keyExtractor={(item) => item.id}
          numColumns={NUM_COLUMNS}
          contentContainerStyle={{
            paddingHorizontal: HORIZONTAL_PADDING,
            paddingBottom: insets.bottom + 100,
          }}
          columnWrapperStyle={{ gap: GAP }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <SavedProductCard
              product={item}
              onRemove={() => toggleSave(item)}
              onLongPress={onLongPressProduct ? () => onLongPressProduct(item) : undefined}
            />
          )}
        />
      )}
    </View>
  );
}
