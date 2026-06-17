import { StatusBar } from 'expo-status-bar';
import { ConnectionsScreen } from '../../components/profile/ConnectionsScreen';

export default function ConnectionsRoute() {
  return (
    <>
      <StatusBar style="light" />
      <ConnectionsScreen />
    </>
  );
}
