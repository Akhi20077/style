import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { AppleIcon } from '../icons/AppleIcon';
import { GoogleIcon } from '../icons/GoogleIcon';

interface SocialAuthButtonsProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onError: (message: string) => void;
}

export function SocialAuthButtons({
  loading,
  onLoadingChange,
  onError,
}: SocialAuthButtonsProps) {
  const { signInWithApple, signInWithGoogle } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
    }
  }, []);

  const handleSocialSignIn = async (provider: 'apple' | 'google') => {
    if (loading) return;

    onLoadingChange(true);
    onError('');

    const { error } =
      provider === 'apple' ? await signInWithApple() : await signInWithGoogle();

    onLoadingChange(false);

    if (error) {
      onError(error);
    }
  };

  const showApple = Platform.OS === 'ios' ? appleAvailable : true;

  return (
    <View className="gap-3">
      {showApple && (
        <Pressable
          onPress={() => handleSocialSignIn('apple')}
          disabled={loading}
          className={`flex-row items-center justify-center gap-3 rounded-2xl bg-white py-4 ${
            loading ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <AppleIcon size={20} color="#000000" />
          <Text className="text-[15px] font-semibold text-black">Continue with Apple</Text>
        </Pressable>
      )}

      <Pressable
        onPress={() => handleSocialSignIn('google')}
        disabled={loading}
        className={`flex-row items-center justify-center gap-3 rounded-2xl border border-style-border bg-style-elevated py-4 ${
          loading ? 'opacity-50' : 'opacity-100'
        }`}
      >
        <GoogleIcon size={20} />
        <Text className="text-[15px] font-semibold text-style-text">Continue with Google</Text>
      </Pressable>

      {loading && (
        <View className="items-center py-1">
          <ActivityIndicator color="#7678ED" />
        </View>
      )}
    </View>
  );
}
