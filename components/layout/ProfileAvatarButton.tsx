import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { getUserProfile } from '../../lib/userProfile';

interface ProfileAvatarButtonProps {
  size?: number;
}

export function ProfileAvatarButton({ size = 40 }: ProfileAvatarButtonProps) {
  const router = useRouter();
  const { user } = useAuth();
  const profile = getUserProfile(user);

  const initial = profile.displayName[0]?.toUpperCase() ?? 'S';

  return (
    <Pressable
      onPress={() => router.push('/(tabs)/profile')}
      className="overflow-hidden rounded-full border border-style-border bg-style-elevated"
      style={{ width: size, height: size }}
    >
      {profile.avatarUrl ? (
        <Image
          source={{ uri: profile.avatarUrl }}
          style={{ width: size, height: size }}
          contentFit="cover"
        />
      ) : (
        <View className="flex-1 items-center justify-center bg-style-indigo/30">
          <Text className="text-sm font-bold text-style-text">{initial}</Text>
        </View>
      )}
    </Pressable>
  );
}
