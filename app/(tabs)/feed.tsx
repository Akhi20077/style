import { StatusBar } from 'expo-status-bar';
import { SwipeFeedScreen } from '../../components/swipe-feed/SwipeFeedScreen';

export default function FeedScreen() {
  return (
    <>
      <StatusBar style="light" />
      <SwipeFeedScreen />
    </>
  );
}
