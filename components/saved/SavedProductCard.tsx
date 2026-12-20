import { Ionicons } from '@expo/vector-icons';
import { Dimensions, Pressable, Text, View } from 'react-native';
import { FEED_IMAGE_WIDTH, sizedImageUrl } from '../../lib/imageUrl';
import { openProductLink } from '../../lib/openProductLink';
import { Product } from '../../types/feed';
import { ProductImageCarousel } from '../product/ProductImageCarousel';
import { ProductPrice } from '../product/ProductPrice';

const GAP = 12;
const NUM_COLUMNS = 2;
const HORIZONTAL_PADDING = 16;
const SCREEN_WIDTH = Dimensions.get('window').width;
export const SAVED_CARD_WIDTH =
  (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

interface SavedProductCardProps {
  product: Product;
  onRemove?: () => void;
  onAddToCollection?: () => void;
  onLongPress?: () => void;
}

export function SavedProductCard({
  product,
  onRemove,
  onAddToCollection,
  onLongPress,
}: SavedProductCardProps) {
  const hasLink = Boolean(product.sourceUrl);
  const imageHeight = SAVED_CARD_WIDTH * 1.3;
  const images = (product.imageUrls.length ? product.imageUrls : [product.imageUrl]).map((url) =>
    sizedImageUrl(url, FEED_IMAGE_WIDTH),
  );

  return (
    <View
      style={{ width: SAVED_CARD_WIDTH, marginBottom: GAP }}
      className="overflow-hidden rounded-xl border border-style-border bg-style-elevated"
    >
      <Pressable onLongPress={onLongPress} delayLongPress={420}>
        <ProductImageCarousel
          images={images}
          width={SAVED_CARD_WIDTH}
          height={imageHeight}
          productId={product.id}
        />
      </Pressable>

      {onRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5"
        >
          <Ionicons name="close" size={14} color="#FFFFFF" />
        </Pressable>
      ) : null}

      {onAddToCollection ? (
        <Pressable
          onPress={onAddToCollection}
          hitSlop={8}
          className="absolute left-2 top-2 rounded-full bg-black/55 p-1.5"
        >
          <Ionicons name="albums-outline" size={14} color="#F7B801" />
        </Pressable>
      ) : null}

      <View className="gap-2 p-3">
        <View className="gap-0.5">
          <Text className="text-[10px] font-semibold uppercase tracking-wider text-style-muted">
            {product.brand}
          </Text>
          <Text className="text-sm font-medium text-style-text" numberOfLines={2}>
            {product.title}
          </Text>
          <ProductPrice price={product.price} compareAtPrice={product.compareAtPrice} />
        </View>

        <Pressable
          onPress={() => openProductLink(product.sourceUrl, product.id)}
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
          {hasLink ? <Ionicons name="open-outline" size={14} color="#FFFFFF" /> : null}
        </Pressable>
      </View>
    </View>
  );
}
