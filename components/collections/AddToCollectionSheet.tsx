import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import {
  addProductToCollection,
  createCollection,
  fetchCollectionsForProduct,
  fetchUserCollections,
  removeProductFromCollection,
} from '../../lib/collections';
import { CollectionSummary } from '../../types/collections';
import { Product } from '../../types/feed';
import { CollectionCover } from './CollectionCover';
import { CreateCollectionModal } from './CreateCollectionModal';

interface AddToCollectionSheetProps {
  visible: boolean;
  product: Product | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export function AddToCollectionSheet({
  visible,
  product,
  onClose,
  onUpdated,
}: AddToCollectionSheetProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!user || !product) return;

    setLoading(true);
    try {
      const [userCollections, inCollections] = await Promise.all([
        fetchUserCollections(user.id),
        fetchCollectionsForProduct(user.id, product.id),
      ]);
      setCollections(userCollections);
      setSelectedIds(inCollections);
    } catch {
      setCollections([]);
      setSelectedIds(new Set());
    } finally {
      setLoading(false);
    }
  }, [user, product]);

  useEffect(() => {
    if (visible && product) {
      void load();
    }
  }, [visible, product, load]);

  const handleToggle = async (collectionId: string) => {
    if (!product) return;

    const isSelected = selectedIds.has(collectionId);
    setTogglingId(collectionId);

    try {
      if (isSelected) {
        await removeProductFromCollection(collectionId, product.id);
        setSelectedIds((current) => {
          const next = new Set(current);
          next.delete(collectionId);
          return next;
        });
      } else {
        await addProductToCollection(collectionId, product.id);
        setSelectedIds((current) => new Set(current).add(collectionId));
      }
      onUpdated?.();
    } catch {
      // Keep UI unchanged on failure.
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreate = async (name: string, description: string) => {
    if (!user || !product) return;

    setCreating(true);
    try {
      const created = await createCollection(user.id, name, description);
      await addProductToCollection(created.id, product.id);
      setCollections((current) => [{ ...created, itemCount: 1, previewImages: [product.imageUrl] }, ...current]);
      setSelectedIds((current) => new Set(current).add(created.id));
      onUpdated?.();
    } finally {
      setCreating(false);
    }
  };

  if (!visible || !product) return null;

  return (
    <>
      <Modal visible transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <Pressable style={styles.scrim} onPress={onClose} />

          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.handle} />
            <Text style={styles.title}>Add to collection</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {product.title}
            </Text>

            <Pressable onPress={() => setCreateOpen(true)} style={styles.newRow}>
              <View style={styles.newIcon}>
                <Ionicons name="add" size={20} color="#7678ED" />
              </View>
              <Text style={styles.newText}>Create new collection</Text>
            </Pressable>

            {loading ? (
              <View style={styles.loading}>
                <ActivityIndicator color="#7678ED" />
              </View>
            ) : (
              <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
                {collections.map((collection) => {
                  const selected = selectedIds.has(collection.id);
                  const busy = togglingId === collection.id;

                  return (
                    <Pressable
                      key={collection.id}
                      onPress={() => void handleToggle(collection.id)}
                      style={styles.row}
                      disabled={busy}
                    >
                      <CollectionCover images={collection.previewImages} size={48} />
                      <View style={styles.rowCopy}>
                        <Text style={styles.rowName} numberOfLines={1}>
                          {collection.name}
                        </Text>
                        <Text style={styles.rowCount}>{collection.itemCount} items</Text>
                      </View>
                      {busy ? (
                        <ActivityIndicator color="#7678ED" size="small" />
                      ) : (
                        <Ionicons
                          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                          size={22}
                          color={selected ? '#7678ED' : '#6B6B6B'}
                        />
                      )}
                    </Pressable>
                  );
                })}

                {!loading && collections.length === 0 ? (
                  <Text style={styles.empty}>No collections yet. Create one above.</Text>
                ) : null}
              </ScrollView>
            )}

            <Pressable onPress={onClose} style={styles.doneButton}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <CreateCollectionModal
        visible={createOpen}
        loading={creating}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    maxHeight: '70%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    paddingHorizontal: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3A3A3A',
    marginTop: 10,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    color: '#6B6B6B',
  },
  newRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    marginBottom: 8,
    paddingVertical: 8,
  },
  newIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#7678ED',
  },
  loading: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  list: {
    maxHeight: 280,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#242424',
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#F5F5F5',
  },
  rowCount: {
    fontSize: 12,
    color: '#6B6B6B',
  },
  empty: {
    paddingVertical: 16,
    fontSize: 14,
    color: '#6B6B6B',
    textAlign: 'center',
  },
  doneButton: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: '#7678ED',
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
