import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
    <View style={styles.root}>
      <Pressable
        onPress={() => handleSocialSignIn('google')}
        disabled={loading}
        style={({ pressed }) => [
          styles.outlineButton,
          loading && styles.disabled,
          pressed && !loading && styles.pressed,
        ]}
      >
        <View style={styles.iconSlot}>
          <GoogleIcon size={20} />
        </View>
        <Text style={styles.outlineLabel}>Continue with Google</Text>
      </Pressable>

      {showApple ? (
        <Pressable
          onPress={() => handleSocialSignIn('apple')}
          disabled={loading}
          style={({ pressed }) => [
            styles.outlineButton,
            loading && styles.disabled,
            pressed && !loading && styles.pressed,
          ]}
        >
          <View style={styles.iconSlot}>
            <AppleIcon size={20} color="#FFFFFF" />
          </View>
          <Text style={styles.outlineLabel}>Continue with Apple</Text>
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.spinner}>
          <ActivityIndicator color="#1DB954" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },
  outlineButton: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#727272',
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSlot: {
    position: 'absolute',
    left: 20,
  },
  outlineLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  spinner: {
    alignItems: 'center',
    paddingVertical: 4,
  },
});
