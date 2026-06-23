import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { searchCatalogProducts } from '../../lib/posts';
import { Product } from '../../types/feed';
import { DraftPostTag } from '../../types/posts';

interface TagAddModalProps {
  visible: boolean;
  position: { x: number; y: number } | null;
  onClose: () => void;
  onAddCatalog: (product: Product, position: { x: number; y: number } | null) => void;
  onAddCustom: (input: {
    label: string;
    sourceUrl: string;
    imageUri: string;
    position: { x: number; y: number } | null;
  }) => void;
}

export function TagAddModal({
  visible,
  position,
  onClose,
  onAddCatalog,
  onAddCustom,
}: TagAddModalProps) {
  const [mode, setMode] = useState<'catalog' | 'custom'>('catalog');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customImageUri, setCustomImageUri] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) {
      setMode('catalog');
      setQuery('');
      setResults([]);
      setCustomLabel('');
      setCustomUrl('');
      setCustomImageUri(null);
      setError('');
      return;
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || mode !== 'catalog') return;

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const timeout = setTimeout(() => {
      setSearching(true);
      searchCatalogProducts(trimmed)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);

    return () => clearTimeout(timeout);
  }, [query, visible, mode]);

  const pickCustomImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo access to add a product image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setCustomImageUri(result.assets[0].uri);
      setError('');
    }
  };

  const submitCustom = () => {
    if (!customLabel.trim()) {
      setError('Add a name for this item.');
      return;
    }
    if (!customUrl.trim()) {
      setError('Add a link to the product.');
      return;
    }
    if (!customImageUri) {
      setError('Add a photo of the product.');
      return;
    }

    onAddCustom({
      label: customLabel.trim(),
      sourceUrl: customUrl.trim(),
      imageUri: customImageUri,
      position,
    });
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>Tag item</Text>

          <View style={styles.modeRow}>
            <Pressable
              onPress={() => setMode('catalog')}
              style={[styles.modeChip, mode === 'catalog' && styles.modeChipActive]}
            >
              <Text style={[styles.modeText, mode === 'catalog' && styles.modeTextActive]}>
                From catalog
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('custom')}
              style={[styles.modeChip, mode === 'custom' && styles.modeChipActive]}
            >
              <Text style={[styles.modeText, mode === 'custom' && styles.modeTextActive]}>
                Custom link
              </Text>
            </Pressable>
          </View>

          {mode === 'catalog' ? (
            <>
              <View style={styles.searchField}>
                <Ionicons name="search" size={14} color="#6B6B6B" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search products"
                  placeholderTextColor="#6B6B6B"
                  style={styles.searchInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {searching ? (
                <ActivityIndicator color="#7678ED" style={styles.loader} />
              ) : (
                <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
                  {results.map((product) => (
                    <Pressable
                      key={product.id}
                      onPress={() => {
                        onAddCatalog(product, position);
                        onClose();
                      }}
                      style={styles.resultRow}
                    >
                      <Image
                        source={{ uri: product.imageUrl }}
                        style={styles.resultImage}
                        contentFit="cover"
                      />
                      <View style={styles.resultCopy}>
                        <Text style={styles.resultBrand}>{product.brand}</Text>
                        <Text style={styles.resultTitle} numberOfLines={2}>
                          {product.title}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                  {query.trim() && !searching && results.length === 0 ? (
                    <Text style={styles.hint}>No catalog matches. Try a custom link instead.</Text>
                  ) : null}
                </ScrollView>
              )}
            </>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.customForm}>
              <TextInput
                value={customLabel}
                onChangeText={setCustomLabel}
                placeholder="Item name"
                placeholderTextColor="#6B6B6B"
                style={styles.input}
              />
              <TextInput
                value={customUrl}
                onChangeText={setCustomUrl}
                placeholder="Product link (https://...)"
                placeholderTextColor="#6B6B6B"
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <Pressable onPress={() => void pickCustomImage()} style={styles.imagePicker}>
                {customImageUri ? (
                  <Image source={{ uri: customImageUri }} style={styles.pickedImage} contentFit="cover" />
                ) : (
                  <>
                    <Ionicons name="image-outline" size={24} color="#7678ED" />
                    <Text style={styles.imagePickerText}>Add product photo</Text>
                  </>
                )}
              </Pressable>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <Pressable onPress={submitCustom} style={styles.addButton}>
                <Text style={styles.addButtonText}>Add tag</Text>
              </Pressable>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

export function draftTagLabel(tag: DraftPostTag): string {
  if (tag.product) return tag.product.title;
  return tag.customLabel ?? 'Custom item';
}

export function draftTagImage(tag: DraftPostTag): string | null {
  if (tag.product) return tag.product.imageUrl;
  return tag.customImageUrl;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    maxHeight: '75%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    paddingHorizontal: 20,
    paddingBottom: 24,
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
  title: { fontSize: 18, fontWeight: '700', color: '#F5F5F5', marginBottom: 12 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  modeChip: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingVertical: 10,
  },
  modeChipActive: { borderColor: '#7678ED', backgroundColor: 'rgba(118,120,237,0.15)' },
  modeText: { fontSize: 13, fontWeight: '600', color: '#6B6B6B' },
  modeTextActive: { color: '#F5F5F5' },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#F5F5F5', paddingVertical: 0 },
  loader: { marginVertical: 24 },
  results: { maxHeight: 280 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#242424',
  },
  resultImage: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#1C1C1C' },
  resultCopy: { flex: 1, gap: 2 },
  resultBrand: { fontSize: 11, fontWeight: '600', color: '#6B6B6B', textTransform: 'uppercase' },
  resultTitle: { fontSize: 14, color: '#F5F5F5' },
  hint: { paddingVertical: 16, fontSize: 13, color: '#6B6B6B', textAlign: 'center' },
  customForm: { gap: 12, paddingBottom: 8 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1C1C1C',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#F5F5F5',
  },
  imagePicker: {
    height: 120,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderStyle: 'dashed',
    backgroundColor: '#1C1C1C',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  pickedImage: { width: '100%', height: '100%' },
  imagePickerText: { fontSize: 13, color: '#7678ED', fontWeight: '600' },
  error: { fontSize: 13, color: '#F35B04' },
  addButton: {
    borderRadius: 12,
    backgroundColor: '#7678ED',
    paddingVertical: 14,
    alignItems: 'center',
  },
  addButtonText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
});
