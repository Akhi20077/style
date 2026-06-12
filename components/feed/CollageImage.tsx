import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CollageSlot, Product } from '../../types/feed';
import { useSaved } from '../../contexts/SavedContext';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface CollageImageProps {
  product: Product;
  slot: CollageSlot;
  containerWidth: number;
  containerHeight: number;
  enterIndex: number;
  animateKey: string;
}

export function CollageImage({
  product,
  slot,
  containerWidth,
  containerHeight,
  enterIndex,
  animateKey,
}: CollageImageProps) {
  const { isSaved, toggleSave } = useSaved();
  const saved = isSaved(product.id);
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const enterOpacity = useSharedValue(0);
  const enterScale = useSharedValue(0.92);

  useEffect(() => {
    enterOpacity.value = 0;
    enterScale.value = 0.92;
    enterOpacity.value = withDelay(enterIndex * 38, withTiming(1, { duration: 280 }));
    enterScale.value = withDelay(
      enterIndex * 38,
      withSpring(1, { damping: 13, stiffness: 175 }),
    );
  }, [animateKey, enterIndex, enterOpacity, enterScale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [{ scale: scale.value * enterScale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withSpring(0.95, { damping: 12, stiffness: 400 }),
      withSpring(1, { damping: 10, stiffness: 300 }),
    );
    toggleSave(product);
  };

  const tileWidth = (slot.width / 100) * containerWidth;
  const tileHeight = (slot.height / 100) * containerHeight;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={6}
      style={[
        {
          position: 'absolute',
          top: (slot.top / 100) * containerHeight,
          left: (slot.left / 100) * containerWidth,
          width: tileWidth,
          height: tileHeight,
          zIndex: slot.zIndex,
        },
        animatedStyle,
        Platform.select({
          ios: {
            shadowColor: '#7678ED',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: pressed ? 0.25 : 0.1,
            shadowRadius: pressed ? 6 : 3,
          },
          android: {
            elevation: pressed ? 4 : 2,
          },
        }),
      ]}
    >
      <View
        className="flex-1 overflow-hidden rounded-lg p-px"
        style={{
          borderWidth: 1,
          borderColor: pressed || saved ? 'rgba(118,120,237,0.65)' : 'rgba(255,255,255,0.1)',
          backgroundColor: 'rgba(255,255,255,0.03)',
        }}
      >
        <View className="flex-1 overflow-hidden rounded-[7px] bg-style-surface">
          <Image
            source={{ uri: product.imageUrl }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={200}
          />
        </View>
      </View>

      {saved && (
        <View className="absolute right-3 top-3 rounded-full border border-style-periwinkle/40 bg-black/55 p-1.5">
          <Ionicons name="bookmark" size={12} color="#7678ED" />
        </View>
      )}
    </AnimatedPressable>
  );
}
