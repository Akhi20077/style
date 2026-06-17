import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams } from 'expo-router';
import { InstagramProfileView } from '../../components/profile/InstagramProfileView';
import { useAuth } from '../../contexts/AuthContext';

export default function UserProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  if (!id) return null;

  return (
    <>
      <StatusBar style="light" />
      <InstagramProfileView userId={id} isOwnProfile={user?.id === id} />
    </>
  );
}
