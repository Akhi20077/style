import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SavedProductCard } from '../../components/saved/SavedProductCard';
import { useSavedProductActions } from '../../hooks/useSavedProductActions';
import { fetchBrandProducts } from '../../lib/brands';
import { Product } from '../../types/feed';

export default function BrandScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const brandName = decodeURIComponent(name ?? '');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showSavedProductActions } = useSavedProductActions();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProducts(await fetchBrandProducts(brandName));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this brand');
    } finally {
      setLoading(false);
    }
  }, [brandName]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={8}>
          <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {brandName}
        </Text>
        <View style={styles.backButton} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#7678ED" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.message}>{error}</Text>
          <Pressable onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.column}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 40 }}
          ListHeaderComponent={
            <Text style={styles.count}>
              {products.length} {products.length === 1 ? 'piece' : 'pieces'}
            </Text>
          }
          ListEmptyComponent={<Text style={styles.message}>No products from this brand yet.</Text>}
          renderItem={({ item }) => (
            <SavedProductCard product={item} onLongPress={() => showSavedProductActions(item)} />
          )}
        />
      )}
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
  column: { paddingHorizontal: 16, justifyContent: 'space-between' },
  count: { paddingHorizontal: 16, marginBottom: 12, fontSize: 13, color: '#6B6B6B' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  message: { textAlign: 'center', fontSize: 15, color: '#C8C8C8', padding: 32 },
  retry: { marginTop: 16, borderRadius: 8, backgroundColor: '#1C1C1C', paddingHorizontal: 20, paddingVertical: 12 },
  retryText: { fontSize: 14, fontWeight: '600', color: '#F5F5F5' },
});
