import { isSupabaseConfigured, supabase } from './supabase';

const AVATAR_BUCKET = 'avatars';

function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured. Add your credentials to .env');
  }
}

function getExtension(uri: string): string {
  const match = uri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

function getContentType(ext: string): string {
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
    case 'heif':
      return 'image/heic';
    default:
      return 'image/jpeg';
  }
}

export async function uploadAvatar(userId: string, imageUri: string): Promise<string> {
  requireSupabase();

  const ext = getExtension(imageUri);
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const response = await fetch(imageUri);

  if (!response.ok) {
    throw new Error('Could not read the selected image.');
  }

  const arrayBuffer = await response.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, arrayBuffer, {
      contentType: getContentType(ext),
      upsert: true,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  const publicUrl = data.publicUrl;

  const { error: updateError } = await supabase.auth.updateUser({
    data: { avatar_url: publicUrl },
  });

  if (updateError) {
    throw new Error(updateError.message);
  }

  await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
    .eq('id', userId);

  return publicUrl;
}

export async function updateProfileDetails(input: {
  fullName: string;
  phone: string;
}): Promise<void> {
  requireSupabase();

  const fullName = input.fullName.trim();
  const phone = input.phone.trim();

  const { error } = await supabase.auth.updateUser({
    data: {
      full_name: fullName,
      phone: phone || null,
    },
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateEmail(email: string): Promise<void> {
  requireSupabase();

  const trimmed = email.trim();
  if (!trimmed) {
    throw new Error('Please enter an email address.');
  }

  const { error } = await supabase.auth.updateUser({ email: trimmed });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updatePassword(password: string): Promise<void> {
  requireSupabase();

  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw new Error(error.message);
  }
}
