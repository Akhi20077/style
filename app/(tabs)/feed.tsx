import { StatusBar } from 'expo-status-bar';
import { PostsFeed } from '../../components/feed/PostsFeed';

export default function FeedScreen() {
  return (
    <>
      <StatusBar style="light" />
      <PostsFeed />
    </>
  );
}
