import { StatusBar } from 'expo-status-bar';
import { ProfileScreen } from '../components/profile/ProfileScreen';

export default function ProfileRoute() {
  return (
    <>
      <StatusBar style="light" />
      <ProfileScreen />
    </>
  );
}
