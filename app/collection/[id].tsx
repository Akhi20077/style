import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollectionCover } from '../../components/collections/CollectionCover';
import { SavedProductCard } from '../../components/saved/SavedProductCard';
import { useAuth } from '../../contexts/AuthContext';
import { useSaved } from '../../contexts/SavedContext';
import {
  addProductToCollection,
  deleteCollection,
  fetchCollectionDetail,
  removeProductFromCollection,
  updateCollection,
} from '../../lib/collections';
import { CollectionDetail } from '../../types/collections';
import { Product } from '../../types/feed';

export default function CollectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { savedProducts } = useSaved();

  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const isOwnCollection = Boolean(user && collection && collection.userId === user.id);

  const load = useCallback(async () => {
    if (!id) return;

    try {
      const detail = await fetchCollectionDetail(id);
      if (!detail) {
        setError('Collection not found.');
        setCollection(null);
        return;
      }
      setCollection(detail);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection');
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [load]);

  const handleRemove = async (product: Product) => {
    if (!collection || !isOwnCollection) return;

    await removeProductFromCollection(collection.id, product.id);
    setCollection((current) =>
      current
        ? {
            ...current,
            products: current.products.filter((p) => p.id !== product.id),
            itemCount: current.itemCount - 1,
            previewImages: current.products
              .filter((p) => p.id !== product.id)
              .slice(0, 4)
              .map((p) => p.imageUrl),
          }
        : current,
    );
  };

  const openMenu = () => {
    if (!collection || !isOwnCollection) return;

    const rename = () => {
      if (Platform.OS === 'ios') {
        Alert.prompt(
          'Rename collection',
          undefined,
          async (text) => {
            if (!text?.trim()) return;
            await updateCollection(collection.id, { name: text.trim() });
            await load();
          },
          'plain-text',
          collection.name,
        );
        return;
      }

      Alert.alert('Rename collection', 'Use the edit flow on web for now.');
    };

    const options = ['Rename', 'Delete collection', 'Cancel'];
    const destructiveButtonIndex = 1;
    const cancelButtonIndex = 2;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, destructiveButtonIndex, cancelButtonIndex },
        async (index) => {
          if (index === 0) rename();
          if (index === 1) {
            await deleteCollection(collection.id);
            router.back();
          }
        },
      );
      return;
    }

    Alert.alert(collection.name, undefined, [
      { text: 'Rename', onPress: rename },
      {
        text: 'Delete collection',
        style: 'destructive',
        onPress: async () => {
          await deleteCollection(collection.id);
          router.back();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const openAddFromSaved = () => {
    setAddMenuOpen(false);
    if (!savedProducts.length) {
      Alert.alert('No saved items', 'Save pieces on Discover first, then add them here.');
      return;
    }

    if (savedProducts.length === 1) {
      if (!collection) return;
      void addProductToCollection(collection.id, savedProducts[0].id).then(load);
      return;
    }

    const available = savedProducts.filter(
      (product) => !collection?.products.some((p) => p.id === product.id),
    );

    if (!available.length) {
      Alert.alert('All saved items are already in this collection.');
      return;
    }

    const buttons = available.slice(0, 8).map((product) => ({
      text: product.title,
      onPress: async () => {
        if (!collection) return;
        await addProductToCollection(collection.id, product.id);
        await load();
      },
    }));

    Alert.alert('Add from saved', 'Pick a saved item to add', [
      ...buttons,
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#7678ED" />
      </View>
    );
  }

  if (error || !collection) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top, paddingHorizontal: 32 }]}>
        <Text style={styles.errorText}>{error ?? 'Collection not found'}</Text>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: '#0A0A0A' }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.topBarSide}>
            <Ionicons name="chevron-back" size={26} color="#F5F5F5" />
          </Pressable>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {collection.name}
          </Text>
          {isOwnCollection ? (
            <Pressable onPress={openMenu} style={styles.topBarSide}>
              <Ionicons name="ellipsis-horizontal" size={22} color="#F5F5F5" />
            </Pressable>
          ) : (
            <View style={styles.topBarSide} />
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <CollectionCover images={collection.previewImages} size={180} />
          <View style={styles.heroCopy}>
            <Text style={styles.collectionName}>{collection.name}</Text>
            {collection.description ? (
              <Text style={styles.collectionDescription}>{collection.description}</Text>
            ) : null}
            <Text style={styles.collectionCount}>
              {collection.itemCount} {collection.itemCount === 1 ? 'item' : 'items'}
            </Text>
          </View>
        </View>

        {isOwnCollection ? (
          <Pressable onPress={() => setAddMenuOpen(true)} style={styles.addButton}>
            <Ionicons name="add" size={18} color="#F5F5F5" />
            <Text style={styles.addButtonText}>Add items</Text>
          </Pressable>
        ) : null}

        {collection.products.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No items yet</Text>
            <Text style={styles.emptySubtitle}>
              {isOwnCollection
                ? 'Add saved pieces to start building this collection.'
                : 'This collection is empty.'}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {collection.products.map((product) => (
              <SavedProductCard
                key={product.id}
                product={product}
                onRemove={isOwnCollection ? () => void handleRemove(product) : undefined}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {addMenuOpen ? (
        <Pressable style={styles.menuScrim} onPress={() => setAddMenuOpen(false)}>
          <View style={[styles.menu, { bottom: insets.bottom + 24 }]}>
            <Pressable onPress={openAddFromSaved} style={styles.menuItem}>
              <Text style={styles.menuItemText}>From saved items</Text>
            </Pressable>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0A',
  },
  errorText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#F5F5F5',
  },
  backButton: {
    marginTop: 20,
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2A2A2A',
    paddingHorizontal: 4,
  },
  topBarSide: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  hero: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  heroCopy: {
    flex: 1,
    justifyContent: 'center',
    gap: 6,
  },
  collectionName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F5F5F5',
  },
  collectionDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: '#C8C8C8',
  },
  collectionCount: {
    fontSize: 13,
    color: '#6B6B6B',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 10,
    backgroundColor: '#1C1C1C',
    paddingVertical: 10,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 40,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
  },
  menuScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
  },
  menu: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    overflow: 'hidden',
  },
  menuItem: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  menuItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#F5F5F5',
  },
});
