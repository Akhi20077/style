import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTACT_EMAIL } from '../constants/legal';
import { useAuth } from '../contexts/AuthContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Row({
  icon,
  label,
  onPress,
  destructive,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const color = destructive ? '#F35B04' : '#F5F5F5';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
      {!destructive ? <Ionicons name="chevron-forward" size={18} color="#6B6B6B" /> : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signOut, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);

  const handleLogout = async () => {
    await signOut();
    router.replace('/');
  };

  const runDelete = async () => {
    setDeleting(true);
    const { error } = await deleteAccount();
    setDeleting(false);

    if (error) {
      Alert.alert('Could not delete account', error);
      return;
    }
    router.replace('/');
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your profile, saved items and collections. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void runDelete() },
      ],
    );
  };

  const sendFeedback = () => {
    void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Style feedback')}`);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={8}>
          <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <Text style={styles.sectionLabel}>Account</Text>
        <Row icon="person-outline" label="Edit profile" onPress={() => router.push('/profile/edit')} />
        <Row icon="log-out-outline" label="Log out" onPress={() => void handleLogout()} />

        <Text style={styles.sectionLabel}>About</Text>
        <Row icon="chatbubble-outline" label="Send feedback" onPress={sendFeedback} />
        <Row
          icon="shield-checkmark-outline"
          label="Privacy policy"
          onPress={() => router.push('/legal/privacy' as Href)}
        />
        <Row
          icon="document-text-outline"
          label="Terms of service"
          onPress={() => router.push('/legal/terms' as Href)}
        />

        <Text style={styles.sectionLabel}>Danger zone</Text>
        {deleting ? (
          <View style={styles.row}>
            <ActivityIndicator color="#F35B04" />
            <Text style={[styles.rowLabel, { color: '#F35B04' }]}>Deleting account…</Text>
          </View>
        ) : (
          <Row icon="trash-outline" label="Delete account" onPress={confirmDelete} destructive />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0A0A0A' },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingHorizontal: 4,
  },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '600', color: '#F5F5F5' },
  sectionLabel: {
    marginTop: 28,
    marginBottom: 8,
    paddingHorizontal: 20,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#141414',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
  },
  rowPressed: { backgroundColor: '#1C1C1C' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
});
