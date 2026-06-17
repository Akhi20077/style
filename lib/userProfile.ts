import { User } from '@supabase/supabase-js';

export interface UserProfile {
  displayName: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  provider: string;
  memberSince: string;
  isEmailAuth: boolean;
}

export function getUserProfile(user: User | null): UserProfile {
  const email = user?.email ?? '';
  const displayName =
    user?.user_metadata?.full_name ??
    user?.user_metadata?.name ??
    (email ? email.split('@')[0] : 'Style user');
  const phone = user?.phone ?? user?.user_metadata?.phone ?? '';
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null;
  const provider =
    user?.app_metadata?.provider ??
    user?.identities?.[0]?.provider ??
    'email';
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : 'Recently';
  const isEmailAuth =
    provider === 'email' ||
    Boolean(user?.identities?.some((identity) => identity.provider === 'email'));

  return {
    displayName,
    email,
    phone,
    avatarUrl,
    provider,
    memberSince,
    isEmailAuth,
  };
}
