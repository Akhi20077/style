import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AccentBar } from '../components/AccentBar';
import { SocialAuthButtons } from '../components/auth/SocialAuthButtons';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password');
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

    if (!isSupabaseConfigured) {
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-style-bg">
      <StatusBar style="light" />
      <AccentBar height={3} />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerClassName="grow px-6 pb-8"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center pb-8 pt-12">
            <Text className="text-[42px] font-bold tracking-tight text-style-text">Style</Text>
            <View className="mt-4 flex-row gap-1.5">
              <View className="h-2 w-2 rounded-full bg-style-indigo" />
              <View className="h-2 w-2 rounded-full bg-style-periwinkle" />
              <View className="h-2 w-2 rounded-full bg-style-gold" />
              <View className="h-2 w-2 rounded-full bg-style-orange" />
              <View className="h-2 w-2 rounded-full bg-style-vermillion" />
            </View>
            <Text className="mt-3 text-[11px] font-semibold uppercase tracking-[2px] text-style-muted">
              Discover niche fashion
            </Text>
          </View>

          <View className="gap-4">
            <View>
              <Text className="text-[28px] font-bold tracking-tight text-style-text">
                {isSignUp ? 'Create account' : 'Welcome back'}
              </Text>
              <Text className="mt-1 text-base text-style-muted">
                {isSignUp
                  ? 'Start discovering underground brands'
                  : 'Sign in to continue exploring'}
              </Text>
            </View>

            {!isSupabaseConfigured && (
              <View className="rounded-xl border-l-[3px] border-style-gold bg-style-elevated p-4">
                <Text className="text-sm leading-5 text-style-muted">
                  Dev mode — Supabase not configured.
                </Text>
              </View>
            )}

            <SocialAuthButtons
              loading={socialLoading}
              onLoadingChange={setSocialLoading}
              onError={setError}
            />

            <View className="my-2 flex-row items-center gap-3">
              <View className="h-px flex-1 bg-style-border" />
              <Text className="text-xs uppercase tracking-wider text-style-muted">
                or with email
              </Text>
              <View className="h-px flex-1 bg-style-border" />
            </View>

            <View className="gap-4">
              <Input
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                variant="dark"
              />
              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry
                autoComplete="password"
                error={error}
                variant="dark"
              />
            </View>

            <Button
              title={isSignUp ? 'Create Account' : 'Sign In'}
              onPress={handleSubmit}
              loading={loading}
              disabled={socialLoading}
            />

            <Pressable
              onPress={() => {
                setIsSignUp(!isSignUp);
                setError('');
              }}
              className="items-center py-2"
            >
              <Text className="text-base text-style-muted">
                {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                <Text className="font-semibold text-style-periwinkle">
                  {isSignUp ? 'Sign in' : 'Sign up'}
                </Text>
              </Text>
            </Pressable>
          </View>

          <LinearGradient
            colors={['#3D348B', '#7678ED', '#F7B801']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="mt-10 rounded-2xl p-5"
          >
            <Text className="text-lg font-medium leading-7 text-white">
              Swipe. Discover.{'\n'}Define your style.
            </Text>
          </LinearGradient>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
