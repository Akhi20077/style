import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { CollageSlot, Product } from '../../types/feed';
import { useEvents } from '../../contexts/EventsContext';
import { useSaved } from '../../contexts/SavedContext';
import { ProductPrice } from '../product/ProductPrice';

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

const BRAND_GRADIENT = ['#7678ED', '#F7B801', '#F18701'] as const;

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
  const { trackEvent } = useEvents();
  const saved = isSaved(product.id);
  const [pressed, setPressed] = useState(false);
  const highlight = useSharedValue(saved ? 1 : 0);
  const enterOpacity = useSharedValue(0);
  const mountedAtRef = useRef(Date.now());
  const impressionLoggedRef = useRef(false);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    impressionLoggedRef.current = false;
  }, [animateKey, product.id]);

  useEffect(() => {
    if (impressionLoggedRef.current) return;
    impressionLoggedRef.current = true;
    void trackEvent('impression', product.id);
  }, [product.id, trackEvent]);

  useEffect(() => {
    return () => {
      const dwellMs = Date.now() - mountedAtRef.current;
      if (dwellMs >= 500) {
        void trackEvent('dwell', product.id, { dwellMs });
      }
    };
  }, [product.id, trackEvent]);

  useEffect(() => {
    enterOpacity.value = 0;
    enterOpacity.value = withDelay(enterIndex * 25, withTiming(1, { duration: 220 }));
  }, [animateKey, enterIndex, enterOpacity]);

  useEffect(() => {
    highlight.value = withTiming(saved ? 1 : 0, { duration: 200 });
  }, [saved, highlight]);

  const setPressedOn = useCallback(() => {
    setPressed(true);
    highlight.value = withTiming(1, { duration: 100 });
  }, [highlight]);

  const setPressedOff = useCallback(() => {
    setPressed(false);
    if (!saved) {
      highlight.value = withTiming(0, { duration: 200 });
    }
  }, [highlight, saved]);

  const handleSave = useCallback(() => {
    toggleSave(product);
  }, [product, toggleSave]);

  const handleShop = useCallback(() => {
    const url = product.sourceUrl?.trim();
    if (!url) {
      Alert.alert('Link unavailable', 'This product does not have a shop link yet.');
      return;
    }

    void trackEvent('shop_click', product.id);
    void Linking.openURL(url);
  }, [product.id, product.sourceUrl, trackEvent]);

  const handleLongPress = useCallback(() => {
    Alert.alert('Not interested?', 'We will show fewer items like this.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Hide',
        style: 'destructive',
        onPress: () => void trackEvent('hide', product.id),
      },
    ]);
  }, [product.id, trackEvent]);

  const gesture = useMemo(
    () =>
      Gesture.Exclusive(
        Gesture.LongPress()
          .minDuration(400)
          .onStart(() => {
            runOnJS(handleLongPress)();
          }),
        Gesture.Exclusive(
          Gesture.Tap()
            .numberOfTaps(2)
            .maxDuration(250)
            .onBegin(() => {
              runOnJS(setPressedOn)();
            })
            .onFinalize(() => {
              runOnJS(setPressedOff)();
            })
            .onEnd(() => {
              runOnJS(handleShop)();
            }),
          Gesture.Tap()
            .maxDuration(250)
            .onBegin(() => {
              runOnJS(setPressedOn)();
            })
            .onFinalize(() => {
              runOnJS(setPressedOff)();
            })
            .onEnd(() => {
              runOnJS(handleSave)();
            }),
        ),
      ),
    [handleLongPress, handleSave, handleShop, setPressedOff, setPressedOn],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: highlight.value * 0.5,
  }));

  const ringStyle = useAnimatedStyle(() => ({
    padding: highlight.value * 2.5,
  }));

  const innerBorderStyle = useAnimatedStyle(() => ({
    borderWidth: 1,
    borderColor: `rgba(255,255,255,${0.1 * (1 - highlight.value * 0.8)})`,
  }));

  const tileWidth = (slot.width / 100) * containerWidth;
  const tileHeight = (slot.height / 100) * containerHeight;
  const isHighlighted = saved || pressed;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: (slot.top / 100) * containerHeight,
            left: (slot.left / 100) * containerWidth,
            width: tileWidth,
            height: tileHeight,
            zIndex: isHighlighted ? slot.zIndex + 50 : slot.zIndex,
          },
          animatedStyle,
          Platform.select({
            ios: {
              shadowColor: isHighlighted ? '#7678ED' : '#000000',
              shadowOffset: { width: 0, height: isHighlighted ? 4 : 2 },
              shadowOpacity: isHighlighted ? 0.4 : 0.1,
              shadowRadius: isHighlighted ? 12 : 3,
            },
            android: {
              elevation: isHighlighted ? 8 : 2,
            },
          }),
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: 12 }, glowStyle]}
        >
          <LinearGradient
            colors={['rgba(118,120,237,0.55)', 'rgba(247,184,1,0.4)', 'rgba(241,135,1,0.3)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1, borderRadius: 12 }}
          />
        </Animated.View>

        <AnimatedLinearGradient
          colors={[...BRAND_GRADIENT]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[{ flex: 1, borderRadius: 10 }, ringStyle]}
        >
          <Animated.View
            style={[{ flex: 1, borderRadius: 8, overflow: 'hidden' }, innerBorderStyle]}
            className="bg-style-surface"
          >
            <Image
              source={{ uri: product.imageUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={200}
            />
            {isHighlighted && (
              <LinearGradient
                colors={['transparent', 'rgba(61,52,139,0.35)']}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: '40%',
                }}
                pointerEvents="none"
              />
            )}
          </Animated.View>
        </AnimatedLinearGradient>

        {saved && (
          <View className="absolute right-2.5 top-2.5 rounded-full border border-style-gold/50 bg-black/60 p-1.5">
            <Ionicons name="bookmark" size={12} color="#F7B801" />
          </View>
        )}

        <View className="absolute left-2.5 top-2.5">
          <ProductPrice
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            variant="badge"
          />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
