import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Moodboard } from '../../types/feed';
import { BoardHeader } from './BoardHeader';
import { CollageLayout } from './CollageLayout';

const TOP_BAR_HEIGHT = 52;
const BRAND_HEADER_HEIGHT = 32;

interface MoodboardPageProps {
  board: Moodboard;
  boardIndex: number;
  height: number;
}

export function MoodboardPage({ board, boardIndex, height }: MoodboardPageProps) {
  const insets = useSafeAreaInsets();
  const contentTop = insets.top + TOP_BAR_HEIGHT + BRAND_HEADER_HEIGHT;
  const brands = useMemo(
    () => [...new Set(board.products.map((product) => product.brand))],
    [board.products],
  );

  return (
    <View style={{ height }} className="bg-style-bg">
      <View
        style={{
          flex: 1,
          paddingTop: contentTop,
          paddingBottom: 52,
          paddingHorizontal: 2,
        }}
      >
        <CollageLayout
          products={board.products}
          boardIndex={boardIndex}
          animateKey={board.id}
        />
      </View>

      <LinearGradient
        colors={['rgba(10,10,10,0.95)', 'transparent']}
        locations={[0, 1]}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: contentTop + 8,
          zIndex: 10,
        }}
        pointerEvents="none"
      />

      <View
        className="absolute left-0 right-0 z-20 px-3"
        style={{ top: insets.top + TOP_BAR_HEIGHT }}
      >
        <BoardHeader brands={brands} />
      </View>
    </View>
  );
}
