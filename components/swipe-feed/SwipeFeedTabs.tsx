import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SwipeFeedTab } from '../../hooks/useSwipeFeed';

interface SwipeFeedTabsProps {
  activeTab: SwipeFeedTab;
  onTabChange: (tab: SwipeFeedTab) => void;
}

export function SwipeFeedTabs({ activeTab, onTabChange }: SwipeFeedTabsProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]} pointerEvents="box-none">
      <View style={styles.pill}>
        <Pressable
          onPress={() => onTabChange('friends')}
          style={[styles.tab, activeTab === 'friends' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'friends' && styles.tabTextActive]}>
            Friends
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onTabChange('forYou')}
          style={[styles.tab, activeTab === 'forYou' && styles.tabActive]}
        >
          <Text style={[styles.tabText, activeTab === 'forYou' && styles.tabTextActive]}>
            For You
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 50,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(14,14,14,0.55)',
    padding: 4,
    gap: 4,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tabActive: {
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(245,245,245,0.55)',
    letterSpacing: 0.2,
  },
  tabTextActive: {
    color: '#F5F5F5',
  },
});
