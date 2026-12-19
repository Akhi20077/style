import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../../contexts/AuthContext';
import { ProfileView } from '../../components/profile/ProfileView';

export default function ProfileTab() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/" />;
  }

  return (
    <>
      <StatusBar style="light" />
      <ProfileView />
    </>
  );
}
