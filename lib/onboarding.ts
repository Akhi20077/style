import { storage } from './storage';
import { isSupabaseConfigured, supabase } from './supabase';

export const ONBOARDING_REQUIRED_SAVES = 5;

const LOCAL_STORAGE_KEY = 'onboarding_completed';

export async function fetchOnboardingCompleted(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured) {
    return (await storage.getItem(LOCAL_STORAGE_KEY)) === 'true';
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('onboarding_completed_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data?.onboarding_completed_at);
}

export async function markOnboardingCompleted(userId?: string): Promise<void> {
  if (!isSupabaseConfigured) {
    await storage.setItem(LOCAL_STORAGE_KEY, 'true');
    return;
  }

  if (!userId) return;

  const { error } = await supabase
    .from('profiles')
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq('id', userId);

  if (error) {
    throw new Error(error.message);
  }
}
