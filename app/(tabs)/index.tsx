import { StatusBar } from 'expo-status-bar';
import { OnboardingOverlay } from '../../components/onboarding/OnboardingOverlay';
import { VerticalFeed } from '../../components/feed/VerticalFeed';

export default function DiscoverScreen() {
  return (
    <>
      <StatusBar style="light" />
      <VerticalFeed />
      <OnboardingOverlay />
    </>
  );
}
