import { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useContext, useEffect, useState } from 'react';
import {
  updateEmail as updateUserEmail,
  updatePassword as updateUserPassword,
  updateProfileDetails,
  uploadAvatar,
} from '../lib/profile';
import { ensureCurrentUserProfile } from '../lib/profiles';
import { createSessionFromUrl } from '../lib/oauth';
import { resetEventsSession } from '../lib/events';
import { deleteMyAccount } from '../lib/account';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  signInWithApple,
  signInWithFacebook,
  signInWithGoogle,
} from '../lib/oauth';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signInWithApple: () => Promise<{ error: string | null }>;
  signInWithFacebook: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<{ error: string | null }>;
  updateProfile: (input: { fullName: string; phone: string }) => Promise<{ error: string | null }>;
  changeEmail: (email: string) => Promise<{ error: string | null }>;
  changePassword: (password: string) => Promise<{ error: string | null }>;
  changeAvatar: (imageUri: string) => Promise<{ error: string | null; avatarUrl?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function runSocialSignIn(signInFn: () => Promise<unknown>) {
  if (!isSupabaseConfigured) {
    return { error: 'Supabase is not configured. Add your credentials to .env' };
  }

  try {
    await signInFn();
    return { error: null };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Social sign in failed',
    };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
      },
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user) return;

    ensureCurrentUserProfile(session.user).catch(() => {
      // Profile bootstrap failures are handled on profile screens.
    });
  }, [session?.user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const handleUrl = (url: string) => {
      createSessionFromUrl(url).catch(() => {
        // OAuth callback errors are surfaced on the login screen
      });
    };

    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });

    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleUrl(url);
    });

    return () => subscription.remove();
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Add your credentials to .env' };
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signUp = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured. Add your credentials to .env' };
    }

    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    setSession(null);
    resetEventsSession();
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
  };

  const deleteAccount = async () => {
    if (!session?.user?.id) {
      return { error: 'You must be signed in to delete your account.' };
    }

    try {
      await deleteMyAccount(session.user.id);
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to delete account',
      };
    }

    await signOut();
    return { error: null };
  };

  const updateProfile = async (input: { fullName: string; phone: string }) => {
    try {
      await updateProfileDetails(input);
      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update profile',
      };
    }
  };

  const changeEmail = async (email: string) => {
    try {
      await updateUserEmail(email);
      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update email',
      };
    }
  };

  const changePassword = async (password: string) => {
    try {
      await updateUserPassword(password);
      return { error: null };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update password',
      };
    }
  };

  const changeAvatar = async (imageUri: string) => {
    if (!session?.user?.id) {
      return { error: 'You must be signed in to update your photo.' };
    }

    try {
      const avatarUrl = await uploadAvatar(session.user.id, imageUri);
      return { error: null, avatarUrl };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to update photo',
      };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        signIn,
        signUp,
        signInWithGoogle: () => runSocialSignIn(signInWithGoogle),
        signInWithApple: () => runSocialSignIn(signInWithApple),
        signInWithFacebook: () => runSocialSignIn(signInWithFacebook),
        signOut,
        deleteAccount,
        updateProfile,
        changeEmail,
        changePassword,
        changeAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
