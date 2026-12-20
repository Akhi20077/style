import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LEGAL_UPDATED, PRIVACY_POLICY, TERMS_OF_SERVICE } from '../../constants/legal';

export default function LegalScreen() {
  const { doc: docParam } = useLocalSearchParams<{ doc: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const doc = docParam === 'terms' ? TERMS_OF_SERVICE : PRIVACY_POLICY;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={8}>
          <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
        </Pressable>
        <Text style={styles.title}>{doc.title}</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 40 }}>
        <Text style={styles.updated}>Last updated {LEGAL_UPDATED}</Text>
        {doc.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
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
  updated: { fontSize: 13, color: '#6B6B6B', marginBottom: 8 },
  section: { marginTop: 20 },
  heading: { fontSize: 16, fontWeight: '700', color: '#F5F5F5', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 22, color: '#C8C8C8' },
});
