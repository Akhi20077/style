import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  draftTagImage,
  draftTagLabel,
  TagAddModal,
} from '../../components/posts/TagAddModal';
import { FitImageTagMarkers } from '../../components/posts/ProfilePostsGrid';
import { useAuth } from '../../contexts/AuthContext';
import { createFitPost } from '../../lib/posts';
import { DraftPostTag } from '../../types/posts';
import { Product } from '../../types/feed';

export default function CreatePostScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState<DraftPostTag[]>([]);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [pendingPosition, setPendingPosition] = useState<{ x: number; y: number } | null>(null);
  const [posting, setPosting] = useState(false);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to share your fit.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setImageUri(result.assets[0].uri);
    }
  };

  const openTagModal = (position: { x: number; y: number } | null = null) => {
    setPendingPosition(position);
    setTagModalOpen(true);
  };

  const addCatalogTag = (product: Product, position: { x: number; y: number } | null) => {
    setTags((current) => [
      ...current,
      {
        id: `draft-${Date.now()}-${product.id}`,
        product,
        customLabel: null,
        customImageUrl: null,
        customSourceUrl: null,
        positionX: position?.x ?? null,
        positionY: position?.y ?? null,
      },
    ]);
  };

  const addCustomTag = (input: {
    label: string;
    sourceUrl: string;
    imageUri: string;
    position: { x: number; y: number } | null;
  }) => {
    setTags((current) => [
      ...current,
      {
        id: `draft-${Date.now()}-custom`,
        product: null,
        customLabel: input.label,
        customImageUrl: input.imageUri,
        customSourceUrl: input.sourceUrl,
        positionX: input.position?.x ?? null,
        positionY: input.position?.y ?? null,
      },
    ]);
  };

  const removeTag = (id: string) => {
    setTags((current) => current.filter((tag) => tag.id !== id));
  };

  const handlePost = async () => {
    if (!user || !imageUri) return;

    setPosting(true);
    try {
      const created = await createFitPost(
        user.id,
        imageUri,
        tags.map((tag) => ({
          productId: tag.product?.id ?? null,
          customLabel: tag.customLabel,
          customImageUrl: tag.customImageUrl,
          customSourceUrl: tag.customSourceUrl,
          positionX: tag.positionX,
          positionY: tag.positionY,
        })),
        caption,
      );
      router.replace(`/post/${created.id}` as Href);
    } catch (err) {
      Alert.alert(
        'Could not post',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setPosting(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.topBarSide}>
          <Ionicons name="close" size={24} color="#F5F5F5" />
        </Pressable>
        <Text style={styles.topBarTitle}>New post</Text>
        <Pressable
          onPress={() => void handlePost()}
          disabled={!imageUri || posting}
          style={styles.topBarSide}
        >
          {posting ? (
            <ActivityIndicator color="#7678ED" size="small" />
          ) : (
            <Text style={[styles.postText, !imageUri && styles.postTextDisabled]}>Post</Text>
          )}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {!imageUri ? (
          <Pressable onPress={() => void pickImage()} style={styles.pickArea}>
            <Ionicons name="camera-outline" size={40} color="#7678ED" />
            <Text style={styles.pickTitle}>Add your fit photo</Text>
            <Text style={styles.pickSubtitle}>One photo per post</Text>
          </Pressable>
        ) : (
          <>
            <FitImageTagMarkers
              imageUri={imageUri}
              tags={tags}
              onImagePress={(position) => openTagModal(position)}
            />

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Tagged items ({tags.length})</Text>
                <Pressable onPress={() => openTagModal(null)} hitSlop={8}>
                  <Text style={styles.addLink}>+ Add</Text>
                </Pressable>
              </View>

              {tags.map((tag) => {
                const image = draftTagImage(tag);
                return (
                  <View key={tag.id} style={styles.tagRow}>
                    {image ? (
                      <Image source={{ uri: image }} style={styles.tagThumb} contentFit="cover" />
                    ) : (
                      <View style={[styles.tagThumb, styles.tagThumbFallback]} />
                    )}
                    <Text style={styles.tagLabel} numberOfLines={2}>
                      {draftTagLabel(tag)}
                    </Text>
                    <Pressable onPress={() => removeTag(tag.id)} hitSlop={8}>
                      <Ionicons name="close-circle" size={20} color="#6B6B6B" />
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Caption</Text>
              <TextInput
                value={caption}
                onChangeText={setCaption}
                placeholder="Write a caption..."
                placeholderTextColor="#6B6B6B"
                style={styles.captionInput}
                multiline
                maxLength={300}
              />
            </View>
          </>
        )}
      </ScrollView>

      <TagAddModal
        visible={tagModalOpen}
        position={pendingPosition}
        onClose={() => setTagModalOpen(false)}
        onAddCatalog={addCatalogTag}
        onAddCustom={addCustomTag}
      />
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
    paddingHorizontal: 8,
  },
  topBarSide: {
    width: 64,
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
  postText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#7678ED',
  },
  postTextDisabled: {
    color: '#6B6B6B',
  },
  pickArea: {
    margin: 16,
    height: 320,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    borderStyle: 'dashed',
    backgroundColor: '#141414',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pickTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F5F5F5',
  },
  pickSubtitle: {
    fontSize: 14,
    color: '#6B6B6B',
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#6B6B6B',
  },
  addLink: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7678ED',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#242424',
  },
  tagThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#1C1C1C',
  },
  tagThumbFallback: {
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  tagLabel: {
    flex: 1,
    fontSize: 14,
    color: '#F5F5F5',
  },
  captionInput: {
    minHeight: 80,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#141414',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#F5F5F5',
    textAlignVertical: 'top',
  },
});
