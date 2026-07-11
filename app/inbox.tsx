import { StatusBar } from 'expo-status-bar';
import { NotificationsInbox } from '../components/notifications/NotificationsInbox';

export default function InboxScreen() {
  return (
    <>
      <StatusBar style="light" />
      <NotificationsInbox />
    </>
  );
}
