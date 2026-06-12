import { StatusBar } from 'expo-status-bar';
import { VerticalFeed } from '../../components/feed/VerticalFeed';

export default function DiscoverScreen() {
  return (
    <>
      <StatusBar style="light" />
      <VerticalFeed />
    </>
  );
}
