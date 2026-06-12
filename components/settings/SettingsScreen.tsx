import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const handleLogout = async () => {
    await signOut();
    router.replace('/');
  };

  const email = user?.email ?? 'Signed in user';
  const provider =
    user?.app_metadata?.provider ??
    user?.identities?.[0]?.provider ??
    'email';

  return (
    <View className="flex-1 bg-style-bg" style={{ paddingTop: insets.top + 16 }}>
      <View className="px-4 pb-6">
        <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-style-muted">
          Account
        </Text>
        <Text className="mt-1 text-[28px] font-bold tracking-tight text-style-text">
          Settings
        </Text>
      </View>

      <View className="mx-4 rounded-2xl border border-style-border bg-style-elevated p-4">
        <Text className="text-[10px] font-semibold uppercase tracking-wider text-style-muted">
          Signed in as
        </Text>
        <Text className="mt-1 text-base font-medium text-style-text">{email}</Text>
        <Text className="mt-1 text-sm capitalize text-style-muted">{provider}</Text>
      </View>

      <View className="mt-8 px-4">
        <Pressable
          onPress={handleLogout}
          className="items-center rounded-xl border border-style-vermillion/40 bg-style-vermillion/10 py-4"
        >
          <Text className="text-sm font-semibold text-style-vermillion">Log out</Text>
        </Pressable>
      </View>

      <View className="mt-auto px-4 pb-8" style={{ paddingBottom: insets.bottom + 16 }}>
        <Text className="text-center text-xs text-style-muted">Style · v1.0.0</Text>
      </View>
    </View>
  );
}
