import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSaved } from '../../contexts/SavedContext';
import { openProductLink } from '../../lib/openProductLink';
import { PostTag } from '../../types/posts';
import { ProductPrice } from '../product/ProductPrice';

interface PostTagPopoverProps {
  tag: PostTag;
  onClose: () => void;
}

export function PostTagPopover({ tag, onClose }: PostTagPopoverProps) {
  const { isSaved, toggleSave } = useSaved();

  const isCatalog = Boolean(tag.product);
  const imageUrl = isCatalog ? tag.product!.imageUrl : tag.customImageUrl;
  const title = isCatalog ? tag.product!.title : tag.customLabel ?? 'Custom item';
  const brand = isCatalog ? tag.product!.brand : 'External';
  const sourceUrl = isCatalog ? tag.product!.sourceUrl : tag.customSourceUrl;
  const saved = isCatalog && tag.product ? isSaved(tag.product.id) : false;

  return (
    <View style={styles.card}>
      <Pressable onPress={onClose} style={styles.closeButton} hitSlop={8}>
        <Ionicons name="close" size={16} color="#F5F5F5" />
      </Pressable>

      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" />
      ) : (
        <View style={[styles.image, styles.imageFallback]} />
      )}

      <View style={styles.copy}>
        <Text style={styles.brand}>{brand}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {isCatalog && tag.product ? (
          <ProductPrice price={tag.product.price} compareAtPrice={tag.product.compareAtPrice} />
        ) : null}
      </View>

      <View style={styles.actions}>
        {isCatalog && tag.product ? (
          <Pressable
            onPress={() => void toggleSave(tag.product!)}
            style={[styles.actionButton, saved && styles.actionButtonActive]}
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={14}
              color={saved ? '#F7B801' : '#F5F5F5'}
            />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => void openProductLink(sourceUrl, tag.product?.id)}
          style={styles.shopButton}
        >
          <Text style={styles.shopText}>Shop</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 220,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(20,20,20,0.96)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: 120,
    backgroundColor: '#1C1C1C',
  },
  imageFallback: {
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  copy: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 3,
  },
  brand: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#9E9E9E',
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F5F5F5',
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonActive: {
    borderColor: '#F7B801',
    backgroundColor: 'rgba(247,184,1,0.12)',
  },
  shopButton: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#7678ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
