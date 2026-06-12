import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAvatarButton } from './ProfileAvatarButton';

interface ScreenHeaderProps {
  children?: React.ReactNode;
  showProfile?: boolean;
}

export function ScreenHeader({ children, showProfile = true }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="absolute left-0 right-0 z-50 flex-row items-start justify-between px-4"
      style={{ top: insets.top + 8 }}
      pointerEvents="box-none"
    >
      <View className="flex-1 pr-3" pointerEvents="box-none">
        {children}
      </View>
      {showProfile && <ProfileAvatarButton />}
    </View>
  );
}
