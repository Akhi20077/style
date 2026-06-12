import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useSaved } from '../../contexts/SavedContext';

function ProfileRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-center gap-4 border-b border-style-border px-4 py-4">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-style-surface">
        <Ionicons name={icon} size={18} color="#7678ED" />
      </View>
      <View className="flex-1">
        <Text className="text-[10px] font-semibold uppercase tracking-wider text-style-muted">
          {label}
        </Text>
        <Text className="mt-0.5 text-base text-style-text">{value}</Text>
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { savedProducts } = useSaved();

  const email = user?.email ?? 'style@user.com';
  const displayName =
    user?.user_metadata?.full_name ??
    user?.user_metadata?.name ??
    email.split('@')[0];
  const provider =
    user?.app_metadata?.provider ??
    user?.identities?.[0]?.provider ??
    'email';
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : 'Recently';

  const handleLogout = async () => {
    await signOut();
    router.replace('/');
  };

  return (
    <View className="flex-1 bg-style-bg">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <LinearGradient
          colors={['#3D348B', '#7678ED', '#0A0A0A']}
          locations={[0, 0.45, 1]}
          style={{ paddingTop: insets.top + 16, paddingBottom: 32 }}
        >
          <View className="flex-row items-center justify-between px-4">
            <Pressable
              onPress={() => router.back()}
              className="h-10 w-10 items-center justify-center rounded-full bg-black/20"
            >
              <Ionicons name="chevron-back" size={22} color="#F5F5F5" />
            </Pressable>
            <Text className="text-sm font-semibold uppercase tracking-widest text-white/80">
              Profile
            </Text>
            <View className="h-10 w-10" />
          </View>

          <View className="mt-8 items-center px-4">
            <View className="h-24 w-24 items-center justify-center rounded-full border-2 border-white/20 bg-white/10">
              <Text className="text-3xl font-bold text-white">
                {displayName[0]?.toUpperCase() ?? 'S'}
              </Text>
            </View>
            <Text className="mt-4 text-2xl font-bold text-white">{displayName}</Text>
            <Text className="mt-1 text-sm text-white/70">{email}</Text>
          </View>
        </LinearGradient>

        <View className="-mt-6 mx-4 flex-row gap-3">
          <View className="flex-1 rounded-2xl border border-style-border bg-style-elevated p-4">
            <Text className="text-2xl font-bold text-style-periwinkle">
              {savedProducts.length}
            </Text>
            <Text className="mt-1 text-xs uppercase tracking-wider text-style-muted">
              Saved
            </Text>
          </View>
          <View className="flex-1 rounded-2xl border border-style-border bg-style-elevated p-4">
            <Text className="text-2xl font-bold text-style-gold">—</Text>
            <Text className="mt-1 text-xs uppercase tracking-wider text-style-muted">
              Swipes
            </Text>
          </View>
        </View>

        <View className="mx-4 mt-6 overflow-hidden rounded-2xl border border-style-border bg-style-elevated">
          <Text className="px-4 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[2px] text-style-muted">
            Account
          </Text>
          <ProfileRow icon="mail-outline" label="Email" value={email} />
          <ProfileRow icon="shield-checkmark-outline" label="Sign in method" value={provider} />
          <ProfileRow icon="calendar-outline" label="Member since" value={memberSince} />
        </View>

        <View className="mx-4 mt-6 overflow-hidden rounded-2xl border border-style-border bg-style-elevated">
          <Text className="px-4 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[2px] text-style-muted">
            Style
          </Text>
          <ProfileRow icon="color-palette-outline" label="Aesthetic" value="Not set yet" />
          <ProfileRow icon="shirt-outline" label="Preferences" value="Complete onboarding soon" />
        </View>

        <View className="mx-4 mt-8">
          <Pressable
            onPress={handleLogout}
            className="flex-row items-center justify-center gap-2 rounded-2xl border border-style-vermillion/30 bg-style-vermillion/10 py-4"
          >
            <Ionicons name="log-out-outline" size={18} color="#F35B04" />
            <Text className="text-sm font-semibold text-style-vermillion">Log out</Text>
          </Pressable>
        </View>

        <Text className="mt-6 text-center text-xs text-style-muted">Style · v1.0.0</Text>
      </ScrollView>
    </View>
  );
}
