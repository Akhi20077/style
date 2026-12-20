import * as AppleAuthentication from 'expo-apple-authentication';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { AppleIcon } from '../icons/AppleIcon';
import { GoogleIcon } from '../icons/GoogleIcon';

const BRAND_DOTS = [
  colors.indigo,
  colors.periwinkle,
  colors.gold,
  colors.orange,
  colors.vermillion,
] as const;

type EmailMode = 'signup' | 'login' | null;

function BrandDots() {
  return (
    <View style={styles.dotsRow}>
      {BRAND_DOTS.map((dotColor) => (
        <View key={dotColor} style={[styles.dot, { backgroundColor: dotColor }]} />
      ))}
    </View>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signIn, signUp, signInWithApple, signInWithGoogle } = useAuth();

  const [emailMode, setEmailMode] = useState<EmailMode>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);
  const [error, setError] = useState('');
  const [appleAvailable, setAppleAvailable] = useState(Platform.OS === 'ios');

  const busy = loading || socialLoading;
  const isSignUp = emailMode === 'signup';

  useEffect(() => {
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
    }
  }, []);

  const enterApp = useCallback(() => {
    router.replace('/(tabs)');
  }, [router]);

  const openEmail = (mode: EmailMode) => {
    setEmailMode(mode);
    setError('');
  };

  const closeEmail = () => {
    setEmailMode(null);
    setError('');
  };

  const handleSignUpFree = () => {
    if (!isSupabaseConfigured) {
      enterApp();
      return;
    }
    openEmail('signup');
  };

  const handleLogInLink = () => {
    if (!isSupabaseConfigured) {
      enterApp();
      return;
    }
    openEmail('login');
  };

  const handleSocial = async (provider: 'google' | 'apple') => {
    if (busy) return;
    setSocialLoading(true);
    setError('');
    const { error: authError } =
      provider === 'google' ? await signInWithGoogle() : await signInWithApple();
    setSocialLoading(false);
    if (authError) setError(authError);
  };

  const handleEmailSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Enter your email and password');
      return;
    }

    setLoading(true);
    setError('');

    const { error: authError } = isSignUp
      ? await signUp(email.trim(), password)
      : await signIn(email.trim(), password);

    setLoading(false);

    if (authError) {
      setError(authError);
      return;
    }

    closeEmail();
    if (!isSupabaseConfigured) {
      enterApp();
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      <View style={styles.hero}>
        <Text style={styles.wordmark}>Style</Text>
        <BrandDots />
        <Text style={styles.tagline}>Make fashion fun again.</Text>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        {!isSupabaseConfigured ? (
          <Text style={styles.devNote}>Dev mode — tap any button to continue</Text>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSignUpFree}
          disabled={busy}
          style={[styles.fullWidth, busy && styles.disabled]}
        >
          <LinearGradient
            colors={[colors.indigo, colors.periwinkle]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryLabel}>Sign up free</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleSocial('google')}
          disabled={busy}
          style={[styles.fullWidth, styles.buttonSpacing, busy && styles.disabled]}
        >
          <View style={styles.outlineButton}>
            <View style={styles.iconLeft}>
              <GoogleIcon size={20} />
            </View>
            <Text style={styles.outlineLabel}>Continue with Google</Text>
          </View>
        </TouchableOpacity>

        {Platform.OS === 'ios' ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => handleSocial('apple')}
            disabled={busy || !appleAvailable}
            style={[styles.fullWidth, styles.buttonSpacing, busy && styles.disabled]}
          >
            <View style={styles.outlineButton}>
              <View style={styles.iconLeft}>
                <AppleIcon size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.outlineLabel}>Continue with Apple</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {socialLoading ? (
          <View style={styles.spinner}>
            <ActivityIndicator color={colors.periwinkle} />
          </View>
        ) : null}

        {error && !emailMode ? <Text style={styles.error}>{error}</Text> : null}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleLogInLink}
          disabled={busy}
          style={[styles.fullWidth, styles.loginLink, busy && styles.disabled]}
        >
          <Text style={styles.loginLinkLabel}>Log in</Text>
        </TouchableOpacity>

        <Text style={styles.legal}>
          By continuing you agree to our{' '}
          <Text style={styles.legalLink} onPress={() => router.push('/legal/terms' as Href)}>
            Terms
          </Text>{' '}
          and{' '}
          <Text style={styles.legalLink} onPress={() => router.push('/legal/privacy' as Href)}>
            Privacy Policy
          </Text>
          .
        </Text>
      </View>

      <Modal visible={emailMode !== null} animationType="slide" transparent onRequestClose={closeEmail}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 20 }]}>
            <Text style={styles.modalTitle}>{isSignUp ? 'Sign up free' : 'Log in'}</Text>

            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor="#6B6B6B"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              style={styles.input}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#6B6B6B"
              secureTextEntry
              autoComplete="password"
              style={[styles.input, styles.inputSpacing]}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleEmailSubmit}
              disabled={busy}
              style={[styles.fullWidth, styles.modalButton, busy && styles.disabled]}
            >
              <LinearGradient
                colors={[colors.indigo, colors.periwinkle]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryLabel}>{isSignUp ? 'Sign up free' : 'Log in'}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.85} onPress={closeEmail} style={styles.loginLink}>
              <Text style={styles.loginLinkLabel}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  wordmark: {
    fontSize: 52,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: '#F5F5F5',
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    marginTop: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 3,
  },
  tagline: {
    marginTop: 24,
    textAlign: 'center',
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 38,
    letterSpacing: -0.4,
    color: '#F5F5F5',
  },
  footer: {
    paddingHorizontal: 32,
  },
  fullWidth: {
    width: '100%',
  },
  buttonSpacing: {
    marginTop: 16,
  },
  devNote: {
    textAlign: 'center',
    fontSize: 12,
    color: '#6B6B6B',
    marginBottom: 16,
  },
  primaryButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  outlineButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLeft: {
    position: 'absolute',
    left: 20,
    top: 14,
  },
  outlineLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  loginLink: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginTop: 4,
  },
  loginLinkLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  spinner: {
    alignItems: 'center',
    marginTop: 12,
  },
  error: {
    fontSize: 14,
    color: colors.vermillion,
    textAlign: 'center',
    marginTop: 12,
  },
  disabled: {
    opacity: 0.5,
  },
  legal: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 17,
    color: '#6B6B6B',
    marginTop: 4,
  },
  legalLink: {
    color: '#C8C8C8',
    textDecorationLine: 'underline',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  modalSheet: {
    backgroundColor: '#141414',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    borderColor: '#2A2A2A',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F5F5F5',
    marginBottom: 16,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 20,
    fontSize: 15,
    color: '#F5F5F5',
  },
  inputSpacing: {
    marginTop: 12,
  },
  modalButton: {
    marginTop: 20,
  },
});
