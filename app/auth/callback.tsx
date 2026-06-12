import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { createSessionFromUrl } from '../../lib/oauth';

export default function AuthCallbackScreen() {
  const router = useRouter();

  useEffect(() => {
    const finishAuth = async () => {
      const url = await Linking.getInitialURL();
      if (url) {
        await createSessionFromUrl(url);
      }
      router.replace('/(tabs)');
    };

    finishAuth().catch(() => {
      router.replace('/');
    });
  }, [router]);

  return (
    <View className="flex-1 items-center justify-center bg-style-bg">
      <ActivityIndicator size="large" color="#7678ED" />
    </View>
  );
}
