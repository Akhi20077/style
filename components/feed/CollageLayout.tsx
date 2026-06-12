import { useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import { getCollageLayout } from '../../data/collageLayouts';
import { Product } from '../../types/feed';
import { CollageImage } from './CollageImage';

interface CollageLayoutProps {
  products: Product[];
  boardIndex: number;
  animateKey: string;
}

export function CollageLayout({ products, boardIndex, animateKey }: CollageLayoutProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const slots =
    size.width > 0 && size.height > 0
      ? getCollageLayout(products.length, boardIndex, size.width, size.height)
      : [];

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setSize({ width, height });
    }
  };

  return (
    <View className="flex-1" onLayout={onLayout}>
      {size.height > 0 &&
        products.map((product, index) => {
          const slot = slots[index];
          if (!slot) return null;

          return (
            <CollageImage
              key={`${animateKey}-${product.id}`}
              product={product}
              slot={slot}
              containerWidth={size.width}
              containerHeight={size.height}
              enterIndex={index}
              animateKey={animateKey}
            />
          );
        })}
    </View>
  );
}
