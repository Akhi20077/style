import { View } from 'react-native';
import { BrandCarousel } from './BrandCarousel';

interface BoardHeaderProps {
  brands: string[];
}

export function BoardHeader({ brands }: BoardHeaderProps) {
  return (
    <View className="px-4">
      <BrandCarousel brands={brands} />
    </View>
  );
}
