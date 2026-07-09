import { Dimensions, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FitPostFeedItem } from '../../types/posts';
import { SwipeFeedCard } from './SwipeFeedCard';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_HORIZONTAL_INSET = 14;
const TAB_BAR_OFFSET = 108;
const TOP_HEADER_OFFSET = 56;

interface SwipeFeedDeckProps {
  currentPost: FitPostFeedItem | null;
  nextPost: FitPostFeedItem | null;
  onLike: (post: FitPostFeedItem) => void;
  onSkip: () => void;
  onSave: (post: FitPostFeedItem) => void;
}

export function SwipeFeedDeck({
  currentPost,
  nextPost,
  onLike,
  onSkip,
  onSave,
}: SwipeFeedDeckProps) {
  const insets = useSafeAreaInsets();
  const cardWidth = SCREEN_WIDTH - CARD_HORIZONTAL_INSET * 2;
  const cardHeight =
    SCREEN_HEIGHT - insets.top - insets.bottom - TAB_BAR_OFFSET - TOP_HEADER_OFFSET;

  return (
    <View style={[styles.deck, { paddingTop: insets.top + TOP_HEADER_OFFSET }]}>
      {nextPost ? (
        <SwipeFeedCard
          key={`next-${nextPost.id}`}
          post={nextPost}
          width={cardWidth}
          height={cardHeight}
          isTop={false}
          stackIndex={1}
          onLike={onLike}
          onSkip={onSkip}
          onSave={onSave}
        />
      ) : null}

      {currentPost ? (
        <SwipeFeedCard
          key={currentPost.id}
          post={currentPost}
          width={cardWidth}
          height={cardHeight}
          isTop
          stackIndex={0}
          onLike={onLike}
          onSkip={onSkip}
          onSave={onSave}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
