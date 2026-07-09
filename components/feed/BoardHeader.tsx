import { View } from 'react-native';
import { BrandCarousel } from './BrandCarousel';

interface BoardHeaderProps {
  brands: string[];
}

export function BoardHeader({ brands }: BoardHeaderProps) {
  return (
    <View style={{ height: 32, justifyContent: 'center' }}>
      <BrandCarousel brands={brands} />
    </View>
  );
}
