import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

interface DiscoverSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
}

export function DiscoverSearchBar({ value, onChangeText }: DiscoverSearchBarProps) {
  return (
    <View style={styles.searchBar}>
      <Ionicons name="search" size={16} color="#6B6B6B" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search brands, styles, people..."
        placeholderTextColor="#6B6B6B"
        style={styles.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color="#6B6B6B" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(42,42,42,0.8)',
    backgroundColor: 'rgba(28,28,28,0.95)',
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#F5F5F5',
    paddingVertical: 0,
  },
});
