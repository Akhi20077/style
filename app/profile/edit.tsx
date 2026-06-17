import { StatusBar } from 'expo-status-bar';
import { EditProfileScreen } from '../../components/profile/EditProfileScreen';

export default function EditProfileRoute() {
  return (
    <>
      <StatusBar style="light" />
      <EditProfileScreen />
    </>
  );
}
