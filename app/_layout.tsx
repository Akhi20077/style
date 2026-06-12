import '../global.css';

import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { SavedProvider } from '../contexts/SavedContext';
import { isSupabaseConfigured } from '../lib/supabase';

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading || !isSupabaseConfigured) return;

    const inTabs = segments[0] === '(tabs)';
    const onProfile = segments[0] === 'profile';
    const onLogin = !segments[0];
    const onAuthCallback = segments[0] === 'auth';

    if (!session && (inTabs || onProfile)) {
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
          contentStyle: { backgroundColor: '#0A0A0A' },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="profile" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SavedProvider>
          <RootLayoutNav />
        </SavedProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
