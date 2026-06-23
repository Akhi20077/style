import { isSupabaseConfigured, supabase } from './supabase';

const FIT_POSTS_BUCKET = 'fit-posts';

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

export async function uploadImage(
  userId: string,
  imageUri: string,
  folder: string,
): Promise<string> {
  requireSupabase();

  const ext = getExtension(imageUri);
  const path = `${userId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const response = await fetch(imageUri);

  if (!response.ok) {
    throw new Error('Could not read the selected image.');
  }

  const arrayBuffer = await response.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(FIT_POSTS_BUCKET)
    .upload(path, arrayBuffer, {
      contentType: getContentType(ext),
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = supabase.storage.from(FIT_POSTS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
