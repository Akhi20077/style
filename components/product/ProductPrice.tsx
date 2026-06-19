import { Text, View } from 'react-native';
import { formatPrice, isOnSale } from '../../lib/formatPrice';

interface ProductPriceProps {
  price: number;
  compareAtPrice?: number | null;
  variant?: 'badge' | 'inline';
  currency?: string;
}

export function ProductPrice({
  price,
  compareAtPrice = null,
  variant = 'inline',
  currency = 'USD',
}: ProductPriceProps) {
  const onSale = isOnSale(price, compareAtPrice);

  if (variant === 'badge') {
    return (
      <View className="rounded-md bg-black/65 px-1.5 py-0.5">
        {onSale ? (
          <View className="flex-row items-center gap-1">
            <Text className="text-[10px] font-medium text-white/55 line-through">
              {formatPrice(compareAtPrice!, currency)}
            </Text>
            <Text className="text-[10px] font-semibold text-style-gold">
              {formatPrice(price, currency)}
            </Text>
          </View>
        ) : (
          <Text className="text-[10px] font-semibold text-white">
            {formatPrice(price, currency)}
          </Text>
        )}
      </View>
    );
  }

  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      {onSale ? (
        <>
          <Text className="text-sm font-semibold text-style-gold">
            {formatPrice(price, currency)}
          </Text>
          <Text className="text-sm font-medium text-style-muted line-through">
            {formatPrice(compareAtPrice!, currency)}
          </Text>
        </>
      ) : (
        <Text className="text-sm font-semibold text-style-periwinkle">
          {formatPrice(price, currency)}
        </Text>
      )}
    </View>
  );
}
