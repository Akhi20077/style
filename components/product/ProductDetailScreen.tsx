import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchProductById } from '../../lib/products';
import { openProductLink } from '../../lib/openProductLink';
import { Product } from '../../types/feed';

const IMAGE_SIZE = Dimensions.get('window').width;

export function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    setLoading(true);
    fetchProductById(id)
      .then((data) => {
        if (!data) {
          setError('Product not found.');
          return;
        }
        setProduct(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load product');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const hasLink = Boolean(product?.sourceUrl);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.headerButton}>
          <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
        </Pressable>
        <Text style={styles.headerTitle}>Product</Text>
        <View style={styles.headerButton} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#7678ED" />
        </View>
      ) : null}

      {!loading && error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {!loading && product ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        >
          <Image
            source={{ uri: product.imageUrl }}
            style={styles.heroImage}
            contentFit="cover"
            transition={200}
          />

          <View style={styles.body}>
            <Text style={styles.brand}>{product.brand}</Text>
            <Text style={styles.title}>{product.title}</Text>
            <Text style={styles.price}>${product.price.toFixed(2)}</Text>

            {product.tags.length > 0 ? (
              <View style={styles.tagsRow}>
                {product.tags.map((tag) => (
                  <View key={tag} style={styles.tagChip}>
                    <Text style={styles.tagText}>#{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {product.description ? (
              <Text style={styles.description}>{product.description}</Text>
            ) : (
              <Text style={styles.descriptionMuted}>
                Tap below to view this piece on the brand&apos;s site.
              </Text>
            )}

            <Pressable
              onPress={() => openProductLink(product.sourceUrl)}
              disabled={!hasLink}
              style={[styles.shopButton, !hasLink && styles.shopButtonDisabled]}
            >
              <Text style={[styles.shopButtonText, !hasLink && styles.shopButtonTextDisabled]}>
                {hasLink ? 'Shop on brand site' : 'No shop link available'}
              </Text>
              {hasLink ? <Ionicons name="open-outline" size={18} color="#FFFFFF" /> : null}
            </Pressable>
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  headerButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    fontSize: 16,
    color: '#F5F5F5',
    textAlign: 'center',
  },
  heroImage: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    backgroundColor: '#141414',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 8,
  },
  brand: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    color: '#F5F5F5',
  },
  price: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '700',
    color: '#7678ED',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  tagChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#7678ED',
  },
  description: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
    color: '#D4D4D4',
  },
  descriptionMuted: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
  },
  shopButton: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#7678ED',
    paddingVertical: 14,
  },
  shopButtonDisabled: {
    backgroundColor: '#2A2A2A',
  },
  shopButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  shopButtonTextDisabled: {
    color: '#6B6B6B',
  },
});
