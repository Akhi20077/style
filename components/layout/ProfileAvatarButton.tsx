import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';

interface ProfileAvatarButtonProps {
  size?: number;
}

export function ProfileAvatarButton({ size = 40 }: ProfileAvatarButtonProps) {
  const router = useRouter();
  const { user } = useAuth();

  const email = user?.email ?? '';
  const initial = (email[0] ?? 'S').toUpperCase();

  return (
    <Pressable
      onPress={() => router.push('/profile')}
      className="overflow-hidden rounded-full border border-style-border bg-style-elevated"
      style={{ width: size, height: size }}
    >
      <View className="flex-1 items-center justify-center bg-style-indigo/30">
        {user?.user_metadata?.avatar_url ? (
          <Ionicons name="person" size={size * 0.45} color="#F5F5F5" />
        ) : (
          <Text className="text-sm font-bold text-style-text">{initial}</Text>
        )}
      </View>
    </Pressable>
  );
}
