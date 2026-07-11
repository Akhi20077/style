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
    const onUser = segments[0] === 'user';
    const onConnections = segments[0] === 'connections';
    const rootSegment = segments[0] as string;
    const onCollection = rootSegment === 'collection';
    const onPost = rootSegment === 'post';
    const onInbox = rootSegment === 'inbox';
    const onLogin = !segments[0];
    const onAuthCallback = segments[0] === 'auth';

    const requiresAuth =
      inTabs || onProfile || onUser || onConnections || onCollection || onPost || onInbox;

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
        <Stack.Screen name="post/create" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="post/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="user/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="connections/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="inbox" options={{ animation: 'slide_from_right' }} />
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
