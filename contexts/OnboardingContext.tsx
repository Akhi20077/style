import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useAuth } from './AuthContext';
import { useSaved } from './SavedContext';
import {
  fetchOnboardingCompleted,
  markOnboardingCompleted,
  ONBOARDING_REQUIRED_SAVES,
} from '../lib/onboarding';
import { isSupabaseConfigured } from '../lib/supabase';

export type OnboardingPhase = 'welcome' | 'active' | 'celebration' | 'done';

interface OnboardingContextType {
  isOnboarding: boolean;
  phase: OnboardingPhase;
  savedCount: number;
  requiredSaves: number;
  hasScrolled: boolean;
  loading: boolean;
  startActive: () => void;
  recordScroll: () => void;
  dismissCelebration: () => void;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

function triggerSaveHaptic() {
  if (Platform.OS === 'web') return;
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Haptics unavailable on some simulators
  }
}

function triggerSuccessHaptic() {
  if (Platform.OS === 'web') return;
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Haptics unavailable on some simulators
  }
}

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { savedProducts, loading: savedLoading } = useSaved();
  const savedCount = savedProducts.length;

  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [phase, setPhase] = useState<OnboardingPhase>('welcome');
  const [hasScrolled, setHasScrolled] = useState(false);
  const prevSavedCountRef = useRef(savedCount);
  const completingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (savedLoading) return;

      if (!user) {
        setNeedsOnboarding(false);
        setPhase('done');
        setLoading(false);
        return;
      }

      if (!isSupabaseConfigured) {
        const completed = await fetchOnboardingCompleted('dev');
        if (cancelled) return;
        if (completed || savedCount >= ONBOARDING_REQUIRED_SAVES) {
          setNeedsOnboarding(false);
          setPhase('done');
        } else {
          setNeedsOnboarding(true);
          setPhase('welcome');
        }
        setLoading(false);
        return;
      }

      try {
        const completed = await fetchOnboardingCompleted(user.id);
        if (cancelled) return;

        if (completed || savedCount >= ONBOARDING_REQUIRED_SAVES) {
          if (!completed) {
            await markOnboardingCompleted(user.id);
          }
          setNeedsOnboarding(false);
          setPhase('done');
        } else {
          setNeedsOnboarding(true);
          setPhase('welcome');
        }
      } catch {
        if (cancelled) return;
        setNeedsOnboarding(savedCount < ONBOARDING_REQUIRED_SAVES);
        setPhase(savedCount < ONBOARDING_REQUIRED_SAVES ? 'welcome' : 'done');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setLoading(true);
    load();

    return () => {
      cancelled = true;
    };
  }, [user?.id, savedLoading, savedCount]);

  useEffect(() => {
    if (!needsOnboarding || phase === 'welcome' || phase === 'celebration' || phase === 'done') {
      prevSavedCountRef.current = savedCount;
      return;
    }

    if (savedCount > prevSavedCountRef.current) {
      triggerSaveHaptic();
    }
    prevSavedCountRef.current = savedCount;
  }, [savedCount, needsOnboarding, phase]);

  useEffect(() => {
    if (!needsOnboarding || phase !== 'active' || completingRef.current) return;
    if (savedCount < ONBOARDING_REQUIRED_SAVES) return;

    completingRef.current = true;
    triggerSuccessHaptic();
    setPhase('celebration');
  }, [savedCount, needsOnboarding, phase]);

  const startActive = useCallback(() => {
    setPhase('active');
  }, []);

  const recordScroll = useCallback(() => {
    setHasScrolled(true);
  }, []);

  const dismissCelebration = useCallback(async () => {
    try {
      await markOnboardingCompleted(user?.id);
    } catch {
      // Local state still advances so the user is not stuck.
    }
    setNeedsOnboarding(false);
    setPhase('done');
    completingRef.current = false;
  }, [user?.id]);

  const value = useMemo(
    () => ({
      isOnboarding: needsOnboarding && phase !== 'done',
      phase: needsOnboarding ? phase : 'done',
      savedCount,
      requiredSaves: ONBOARDING_REQUIRED_SAVES,
      hasScrolled,
      loading,
      startActive,
      recordScroll,
      dismissCelebration,
    }),
    [
      needsOnboarding,
      phase,
      savedCount,
      hasScrolled,
      loading,
      startActive,
      recordScroll,
      dismissCelebration,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
