import '../global.css';

import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { EventsProvider } from '../contexts/EventsContext';
import { SavedProvider } from '../contexts/SavedContext';
import { OnboardingProvider } from '../contexts/OnboardingContext';
import { SimilarSearchProvider } from '../contexts/SimilarSearchContext';
import { isSupabaseConfigured } from '../lib/supabase';

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading || !isSupabaseConfigured) return;

    const inTabs = segments[0] === '(tabs)';
    const onProfile = segments[0] === 'profile';
    const rootSegment = segments[0] as string;
    const onCollection = rootSegment === 'collection';
    const onLogin = !segments[0];
    const onAuthCallback = segments[0] === 'auth';

    const onSettings = rootSegment === 'settings';

    const requiresAuth = inTabs || onProfile || onCollection || onSettings;

    if (!session && requiresAuth) {
      router.replace('/');
    } else if (session && onLogin && !onAuthCallback) {
      router.replace('/(tabs)');
    }
  }, [session, loading, segments, router]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#000000' },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="profile/edit" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="collection/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="brand/[name]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="legal/[doc]" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <EventsProvider>
          <SavedProvider>
            <SimilarSearchProvider>
              <OnboardingProvider>
                <RootLayoutNav />
              </OnboardingProvider>
            </SimilarSearchProvider>
          </SavedProvider>
        </EventsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
