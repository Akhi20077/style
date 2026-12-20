import { isSupabaseConfigured, supabase } from './supabase';

const AVATAR_BUCKET = 'avatars';

/**
 * Permanently deletes the signed-in user's account: avatar files first
 * (Storage API), then the account itself via `delete_my_account`, which
 * cascades to profile, saves, collections and taste data.
 */
export async function deleteMyAccount(userId: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }

  const { data: files } = await supabase.storage.from(AVATAR_BUCKET).list(userId);
  if (files && files.length > 0) {
    await supabase.storage
      .from(AVATAR_BUCKET)
      .remove(files.map((file) => `${userId}/${file.name}`));
  }

  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    throw new Error(error.message);
  }
}
