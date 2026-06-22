import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../ui/Button';
import { useOnboarding } from '../../contexts/OnboardingContext';

export function OnboardingOverlay() {
  const insets = useSafeAreaInsets();
  const {
    isOnboarding,
    phase,
    savedCount,
    requiredSaves,
    hasScrolled,
    loading,
    startActive,
    dismissCelebration,
  } = useOnboarding();

  if (loading || !isOnboarding) return null;

  if (phase === 'welcome') {
    return <WelcomeCard onStart={startActive} bottomInset={insets.bottom} />;
  }

  if (phase === 'celebration') {
    return <CelebrationCard onContinue={dismissCelebration} bottomInset={insets.bottom} />;
  }

  return (
    <ActiveGuide
      savedCount={savedCount}
      requiredSaves={requiredSaves}
      hasScrolled={hasScrolled}
      bottomInset={insets.bottom}
    />
  );
}

function WelcomeCard({
  onStart,
  bottomInset,
}: {
  onStart: () => void;
  bottomInset: number;
}) {
  return (
    <View className="absolute inset-0 z-[200] justify-end bg-black/70 px-6" pointerEvents="box-none">
      <View
        className="rounded-3xl border border-style-border bg-style-surface p-6"
        style={{ marginBottom: bottomInset + 100 }}
      >
        <View className="mb-4 h-12 w-12 items-center justify-center rounded-2xl bg-style-indigo/20">
          <Ionicons name="sparkles" size={24} color="#7678ED" />
        </View>
        <Text className="text-2xl font-bold tracking-tight text-style-text">
          Welcome to Style
        </Text>
        <Text className="mt-2 text-base leading-6 text-style-muted">
          Save 5 pieces you love and we&apos;ll learn your taste. It only takes a minute.
        </Text>
        <View className="mt-6">
          <Button title="Let's go" onPress={onStart} />
        </View>
      </View>
    </View>
  );
}

function ActiveGuide({
  savedCount,
  requiredSaves,
  hasScrolled,
  bottomInset,
}: {
  savedCount: number;
  requiredSaves: number;
  hasScrolled: boolean;
  bottomInset: number;
}) {
  const showSaveHint = savedCount < 1;
  const showScrollHint = savedCount >= 1 && !hasScrolled;
  const progress = Math.min(savedCount / requiredSaves, 1);

  return (
    <View className="absolute inset-0 z-[200]" pointerEvents="box-none">
      <View
        className="absolute left-4 right-4"
        style={{ top: 120 }}
        pointerEvents="none"
      >
        <View className="self-center rounded-full border border-style-border bg-style-surface/95 px-4 py-2">
          <Text className="text-sm font-semibold text-style-text">
            {savedCount} of {requiredSaves} saved
          </Text>
        </View>
      </View>

      {showSaveHint ? (
        <View
          className="absolute left-6 right-6 items-center"
          style={{ top: '38%' }}
          pointerEvents="none"
        >
          <TapHint />
          <Text className="mt-3 text-center text-base font-medium text-white">
            Tap pieces you love to save them
          </Text>
        </View>
      ) : null}

      <View
        className="absolute left-4 right-4"
        style={{ bottom: bottomInset + 88 }}
        pointerEvents="none"
      >
        {showScrollHint ? (
          <View className="mb-3 items-center">
            <SwipeHintPulse />
            <Text className="mt-2 text-center text-sm font-medium text-style-muted">
              Swipe up for a fresh board
            </Text>
          </View>
        ) : null}

        <View className="overflow-hidden rounded-2xl border border-style-border bg-style-surface/95 p-4">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-xs font-semibold uppercase tracking-wider text-style-muted">
              Building your taste
            </Text>
            <Text className="text-xs font-semibold text-style-periwinkle">
              {savedCount}/{requiredSaves}
            </Text>
          </View>
          <View className="h-1.5 overflow-hidden rounded-full bg-style-border">
            <LinearGradient
              colors={['#7678ED', '#F7B801']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ width: `${progress * 100}%`, height: '100%' }}
            />
          </View>
          <Text className="mt-2 text-xs text-style-muted">
            {savedCount < requiredSaves
              ? `Save ${requiredSaves - savedCount} more to unlock your personalized feed`
              : 'Almost there...'}
          </Text>
        </View>
      </View>
    </View>
  );
}

function CelebrationCard({
  onContinue,
  bottomInset,
}: {
  onContinue: () => void;
  bottomInset: number;
}) {
  return (
    <View className="absolute inset-0 z-[200] items-center justify-center bg-black/80 px-6">
      <View className="w-full max-w-sm rounded-3xl border border-style-periwinkle/30 bg-style-surface p-6">
        <View className="mb-4 h-14 w-14 items-center justify-center self-center rounded-full bg-style-indigo/20">
          <Ionicons name="checkmark-circle" size={32} color="#F7B801" />
        </View>
        <Text className="text-center text-2xl font-bold text-style-text">You&apos;re all set</Text>
        <Text className="mt-2 text-center text-base leading-6 text-style-muted">
          We&apos;ll use your saves to personalize every board from here on.
        </Text>
        <View className="mt-6" style={{ marginBottom: bottomInset }}>
          <Button title="Start exploring" onPress={onContinue} />
        </View>
      </View>
    </View>
  );
}

function TapHint() {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(withTiming(0.85, { duration: 600 }), withTiming(1, { duration: 600 })),
      -1,
      false,
    );
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 600 }), withTiming(0.5, { duration: 600 })),
      -1,
      false,
    );
  }, [scale, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={style}>
      <View className="rounded-full border border-style-periwinkle/40 bg-style-periwinkle/20 p-4">
        <Ionicons name="hand-left-outline" size={28} color="#F5F5F5" />
      </View>
    </Animated.View>
  );
}

function SwipeHintPulse() {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    translateY.value = withRepeat(
      withSequence(withTiming(-8, { duration: 700 }), withTiming(0, { duration: 700 })),
      -1,
      false,
    );
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 700 }), withTiming(0.35, { duration: 700 })),
      -1,
      false,
    );
  }, [translateY, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={style}>
      <Ionicons name="chevron-up" size={28} color="#7678ED" />
    </Animated.View>
  );
}
