import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSaved } from '../../contexts/SavedContext';
import { openProductLink } from '../../lib/openProductLink';
import { PostTag } from '../../types/posts';
import { ProductPrice } from '../product/ProductPrice';

const CARD_WIDTH = (Dimensions.get('window').width - 48) / 2;

interface PostTaggedItemsProps {
  tags: PostTag[];
}

export function PostTaggedItems({ tags }: PostTaggedItemsProps) {
  const { isSaved, toggleSave } = useSaved();

  if (!tags.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No items tagged on this post.</Text>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {tags.map((tag) => {
        const isCatalog = Boolean(tag.product);
        const imageUrl = isCatalog ? tag.product!.imageUrl : tag.customImageUrl;
        const title = isCatalog ? tag.product!.title : tag.customLabel ?? 'Custom item';
        const brand = isCatalog ? tag.product!.brand : 'External';
        const sourceUrl = isCatalog ? tag.product!.sourceUrl : tag.customSourceUrl;
        const saved = isCatalog && tag.product ? isSaved(tag.product.id) : false;

        return (
          <View key={tag.id} style={styles.card}>
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" />
            ) : (
              <View style={[styles.image, styles.imageFallback]} />
            )}

            <View style={styles.meta}>
              <Text style={styles.brand}>{brand}</Text>
              <Text style={styles.title} numberOfLines={2}>
                {title}
              </Text>
              {isCatalog && tag.product ? (
                <ProductPrice
                  price={tag.product.price}
                  compareAtPrice={tag.product.compareAtPrice}
                />
              ) : null}
            </View>

            <View style={styles.actions}>
              {isCatalog && tag.product ? (
                <Pressable
                  onPress={() => void toggleSave(tag.product!)}
                  style={[styles.saveButton, saved && styles.saveButtonActive]}
                >
                  <Ionicons
                    name={saved ? 'bookmark' : 'bookmark-outline'}
                    size={14}
                    color={saved ? '#F7B801' : '#F5F5F5'}
                  />
                  <Text style={styles.saveText}>{saved ? 'Saved' : 'Save'}</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => void openProductLink(sourceUrl, tag.product?.id)}
                style={styles.shopButton}
              >
                <Text style={styles.shopText}>Shop</Text>
                <Ionicons name="open-outline" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  card: {
    width: CARD_WIDTH,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: CARD_WIDTH * 1.2,
    backgroundColor: '#1C1C1C',
  },
  imageFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    padding: 10,
    gap: 4,
  },
  brand: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  title: {
    fontSize: 13,
    fontWeight: '500',
    color: '#F5F5F5',
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    paddingVertical: 8,
  },
  saveButtonActive: {
    borderColor: '#F7B801',
    backgroundColor: 'rgba(247,184,1,0.1)',
  },
  saveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  shopButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: '#7678ED',
    paddingVertical: 8,
  },
  shopText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  empty: {
    paddingHorizontal: 32,
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#6B6B6B',
  },
});
