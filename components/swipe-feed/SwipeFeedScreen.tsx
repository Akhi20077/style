import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useSwipeFeed } from '../../hooks/useSwipeFeed';
import { SwipeFeedDeck } from './SwipeFeedDeck';
import { SwipeFeedHeader } from './SwipeFeedHeader';

export function SwipeFeedScreen() {
  const { user } = useAuth();
  const {
    tab,
    setTab,
    currentPost,
    nextPost,
    loading,
    error,
    reload,
    handleLike,
    handleSkip,
    handleSaveOutfit,
  } = useSwipeFeed(user?.id);

  const emptyMessage =
    tab === 'friends'
      ? 'Follow people to see their fits here.'
      : 'No outfits yet. Be the first to post a fit.';

  return (
    <View style={styles.screen}>
      <SwipeFeedHeader activeTab={tab} onTabChange={setTab} />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#7678ED" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void reload()} style={styles.retryButton}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : !currentPost ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>{emptyMessage}</Text>
          <Text style={styles.emptySubtitle}>
            Swipe right to like · left to skip · up to save pieces
          </Text>
        </View>
      ) : (
        <SwipeFeedDeck
          currentPost={currentPost}
          nextPost={nextPost}
          onLike={handleLike}
          onSkip={handleSkip}
          onSave={handleSaveOutfit}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#050505',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    gap: 12,
  },
  errorText: {
    fontSize: 15,
    color: '#F5F5F5',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    borderRadius: 999,
    backgroundColor: '#7678ED',
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F5F5F5',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
    textAlign: 'center',
  },
});
