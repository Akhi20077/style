import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Dimensions, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { useSaved } from '../../contexts/SavedContext';
import { openProductLink } from '../../lib/openProductLink';
import { Product } from '../../types/feed';

const GAP = 12;
const NUM_COLUMNS = 2;
const HORIZONTAL_PADDING = 16;
const SCREEN_WIDTH = Dimensions.get('window').width;
const ITEM_WIDTH =
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface SavedProductCardProps {
  product: Product;
  onRemove: () => void;
}

function SavedProductCard({ product, onRemove }: SavedProductCardProps) {
  const hasLink = Boolean(product.sourceUrl);

  return (
    <View style={{ width: ITEM_WIDTH, marginBottom: GAP }} className="overflow-hidden rounded-xl border border-style-border bg-style-elevated">
      <Image
        source={{ uri: product.imageUrl }}
        style={{ width: '100%', height: ITEM_WIDTH * 1.3 }}
        contentFit="cover"
        transition={200}
      />

      <Pressable
        onPress={onRemove}
        hitSlop={8}
        className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5"
      >
        <Ionicons name="close" size={14} color="#FFFFFF" />
      </Pressable>

      <View className="gap-2 p-3">
        <View className="gap-0.5">
          <Text className="text-[10px] font-semibold uppercase tracking-wider text-style-muted">
            {product.brand}
          </Text>
          <Text className="text-sm font-medium text-style-text" numberOfLines={2}>
            {product.title}
          </Text>
          <Text className="text-sm font-semibold text-style-periwinkle">${product.price}</Text>
        </View>

        <Pressable
          onPress={() => openProductLink(product.sourceUrl)}
          disabled={!hasLink}
          className={`flex-row items-center justify-center gap-1.5 rounded-full py-2 ${
            hasLink ? 'bg-style-periwinkle' : 'bg-style-border'
          }`}
        >
          <Text
            className={`text-xs font-semibold ${hasLink ? 'text-white' : 'text-style-muted'}`}
          >
            {hasLink ? 'Shop product' : 'No link'}
          </Text>
          {hasLink && <Ionicons name="open-outline" size={14} color="#FFFFFF" />}
        </Pressable>
      </View>
    </View>
  );
}

export function SavedGrid() {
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
            <SavedProductCard product={item} onRemove={() => toggleSave(item)} />
          )}
        />
      )}
    </View>
  );
}
