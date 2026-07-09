import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSaved } from '../../contexts/SavedContext';
import { openProductLink } from '../../lib/openProductLink';
import { PostTag } from '../../types/posts';
import { ProductPrice } from '../product/ProductPrice';

interface ProductExploreSheetProps {
  tag: PostTag | null;
  visible: boolean;
  onClose: () => void;
}

export function ProductExploreSheet({ tag, visible, onClose }: ProductExploreSheetProps) {
  const insets = useSafeAreaInsets();
  const { isSaved, toggleSave } = useSaved();

  if (!tag) return null;

  const isCatalog = Boolean(tag.product);
  const imageUrl = isCatalog ? tag.product!.imageUrl : tag.customImageUrl;
  const title = isCatalog ? tag.product!.title : tag.customLabel ?? 'Custom item';
  const brand = isCatalog ? tag.product!.brand : 'External';
  const sourceUrl = isCatalog ? tag.product!.sourceUrl : tag.customSourceUrl;
  const saved = isCatalog && tag.product ? isSaved(tag.product.id) : false;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.handle} />

          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" />
          ) : (
            <View style={[styles.image, styles.imageFallback]} />
          )}

          <View style={styles.copy}>
            <Text style={styles.brand}>{brand}</Text>
            <Text style={styles.title}>{title}</Text>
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
                style={[styles.secondaryButton, saved && styles.secondaryButtonActive]}
              >
                <Ionicons
                  name={saved ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color={saved ? '#F7B801' : '#F5F5F5'}
                />
                <Text style={styles.secondaryText}>{saved ? 'Saved' : 'Save Item'}</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => void openProductLink(sourceUrl, tag.product?.id)}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryText}>View Product</Text>
              <Ionicons name="open-outline" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#111111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 10,
    marginBottom: 12,
  },
  image: {
    width: '100%',
    height: 220,
    backgroundColor: '#1C1C1C',
  },
  imageFallback: {
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  copy: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 6,
  },
  brand: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#9E9E9E',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F5F5F5',
    lineHeight: 26,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    paddingHorizontal: 16,
    height: 48,
  },
  secondaryButtonActive: {
    borderColor: 'rgba(247,184,1,0.5)',
    backgroundColor: 'rgba(247,184,1,0.08)',
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#7678ED',
  },
  primaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
