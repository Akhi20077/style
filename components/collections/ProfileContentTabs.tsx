import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type ProfileTab = 'posts' | 'items' | 'collections';

interface ProfileContentTabsProps {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
}

export function ProfileContentTabs({ activeTab, onTabChange }: ProfileContentTabsProps) {
  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => onTabChange('items')}
        style={[styles.tab, activeTab === 'items' && styles.tabActive]}
      >
        <Ionicons
          name={activeTab === 'items' ? 'bookmark' : 'bookmark-outline'}
          size={18}
          color={activeTab === 'items' ? '#F5F5F5' : '#6B6B6B'}
        />
        <Text style={[styles.tabText, activeTab === 'items' && styles.tabTextActive]}>
          Saved
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onTabChange('posts')}
        style={[styles.tab, activeTab === 'posts' && styles.tabActive]}
      >
        <Ionicons
          name={activeTab === 'posts' ? 'grid' : 'grid-outline'}
          size={18}
          color={activeTab === 'posts' ? '#F5F5F5' : '#6B6B6B'}
        />
        <Text style={[styles.tabText, activeTab === 'posts' && styles.tabTextActive]}>
          Posts
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onTabChange('collections')}
        style={[styles.tab, activeTab === 'collections' && styles.tabActive]}
      >
        <Ionicons
          name={activeTab === 'collections' ? 'albums' : 'albums-outline'}
          size={18}
          color={activeTab === 'collections' ? '#F5F5F5' : '#6B6B6B'}
        />
        <Text style={[styles.tabText, activeTab === 'collections' && styles.tabTextActive]}>
          Collections
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#7678ED',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B6B6B',
  },
  tabTextActive: {
    color: '#F5F5F5',
  },
});
