import { Ionicons } from '@expo/vector-icons';
import { Pressable, TextInput, View } from 'react-native';

interface DiscoverSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
}

export function DiscoverSearchBar({ value, onChangeText }: DiscoverSearchBarProps) {
  return (
    <View className="h-10 flex-1 flex-row items-center rounded-full border border-style-border/60 bg-style-elevated/90 px-3">
      <Ionicons name="search" size={16} color="#6B6B6B" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search brands, styles..."
        placeholderTextColor="#6B6B6B"
        className="ml-2 flex-1 text-[14px] text-style-text"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color="#6B6B6B" />
        </Pressable>
      )}
    </View>
  );
}
