import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileAvatarButton } from '../layout/ProfileAvatarButton';
import { DiscoverSearchBar } from './DiscoverSearchBar';

interface DiscoverTopBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
}

export function DiscoverTopBar({ searchQuery, onSearchChange }: DiscoverTopBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="absolute left-0 right-0 z-50 flex-row items-center gap-2.5 px-3"
      style={{ top: insets.top + 6 }}
      pointerEvents="box-none"
    >
      <DiscoverSearchBar value={searchQuery} onChangeText={onSearchChange} />
      <ProfileAvatarButton />
    </View>
  );
}
