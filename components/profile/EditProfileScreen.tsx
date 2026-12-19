import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { ensureCurrentUserProfile, updatePublicProfile } from '../../lib/profiles';
import { isSupabaseConfigured } from '../../lib/supabase';
import { PublicProfile } from '../../types/profile';

function TagsEditor({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  const addTag = () => {
    const value = draft.trim().replace(/^#/, '');
    if (!value || tags.includes(value)) {
      setDraft('');
      return;
    }
    onChange([...tags, value]);
    setDraft('');
  };

  return (
    <View className="gap-3">
      <Text className="text-xs font-semibold uppercase tracking-wider text-style-muted">
        Style tags
      </Text>
      <Text className="-mt-1 text-xs leading-5 text-style-muted">
        Add brands or aesthetics you love, like streetwear or acnestudios.
      </Text>

      <View className="flex-row flex-wrap gap-2">
        {tags.map((tag) => (
          <Pressable
            key={tag}
            onPress={() => onChange(tags.filter((item) => item !== tag))}
            className="flex-row items-center gap-1 rounded-full border border-style-border bg-style-elevated px-3 py-1.5"
          >
            <Text className="text-xs font-medium text-style-periwinkle">#{tag}</Text>
            <Ionicons name="close" size={12} color="#6B6B6B" />
          </Pressable>
        ))}
      </View>

      <View className="flex-row items-center gap-2">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Add a tag"
          placeholderTextColor="#6B6B6B"
          onSubmitEditing={addTag}
          className="flex-1 rounded-xl border border-style-border bg-style-elevated px-4 py-3 text-base text-style-text"
        />
        <Pressable
          onPress={addTag}
          className="rounded-xl bg-style-elevated px-4 py-3"
        >
          <Text className="text-sm font-semibold text-style-periwinkle">Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, changeEmail, changePassword } = useAuth();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [personalTags, setPersonalTags] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    ensureCurrentUserProfile(user)
      .then((data) => {
        setProfile(data);
        setUsername(data.username);
        setDisplayName(data.displayName);
        setBio(data.bio);
        setPersonalTags(data.personalTags);
        setEmail(user.email ?? '');
      })
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : 'Failed to load profile');
      })
      .finally(() => setLoading(false));
  }, [user]);

  const handleSave = async () => {
    if (!user) return;

    setSaving(true);
    setMessage(null);

    try {
      const updated = await updatePublicProfile({
        userId: user.id,
        username,
        displayName,
        bio,
        personalTags,
      });
      setProfile(updated);
      setMessage('Profile updated.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleEmailUpdate = async () => {
    const { error } = await changeEmail(email.trim());
    setMessage(error ?? 'Check your inbox to confirm the new email.');
  };

  const handlePasswordUpdate = async () => {
    if (newPassword !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    const { error } = await changePassword(newPassword);
    if (error) {
      setMessage(error);
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setMessage('Password updated.');
  };

  return (
    <View className="flex-1 bg-style-bg">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center justify-between border-b border-style-border px-4 pb-3"
      >
        <Pressable onPress={() => router.back()} className="h-9 w-9 items-center justify-center">
          <Ionicons name="chevron-back" size={24} color="#F5F5F5" />
        </Pressable>
        <Text className="text-base font-semibold text-style-text">Edit profile</Text>
        <View className="h-9 w-9" />
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 20 }}
        >
          <Input
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            variant="dark"
          />
          <Input
            label="Name"
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
            variant="dark"
          />
          <Input
            label="Bio"
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={3}
            style={{ minHeight: 88, textAlignVertical: 'top' }}
            variant="dark"
          />

          <TagsEditor tags={personalTags} onChange={setPersonalTags} />

          <Button title="Save profile" onPress={handleSave} loading={saving} disabled={loading} />

          {message ? (
            <Text className="text-center text-sm text-style-periwinkle">{message}</Text>
          ) : null}

          <View className="mt-2 gap-4 rounded-2xl border border-style-border bg-style-elevated p-4">
            <Text className="text-[10px] font-semibold uppercase tracking-[2px] text-style-muted">
              Account
            </Text>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              variant="dark"
            />
            <Button title="Update email" onPress={handleEmailUpdate} variant="secondary" />
            <Input
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              variant="dark"
            />
            <Input
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              variant="dark"
            />
            <Button title="Update password" onPress={handlePasswordUpdate} variant="secondary" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
