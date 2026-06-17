import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../../contexts/AuthContext';
import { InstagramProfileView } from '../../components/profile/InstagramProfileView';

export default function ProfileTab() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <>
      <StatusBar style="light" />
      <InstagramProfileView userId={user.id} isOwnProfile />
    </>
  );
}
