import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabase';
import { authenticateWithWallet } from '../lib/wallet-auth';
import {
  createMockEmailUser,
  createMockSession,
  isBackendUnavailable,
  persistMockSession,
  readMockSession,
  clearMockSession,
} from '../lib/auth-offline';
import type { UserProfile } from '../types';
import type { User, Session } from '@supabase/supabase-js';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string; offline?: boolean }>;
  signInWithWallet: (options?: { provider?: import('../lib/fuji').InjectedEthereum; address?: string }) => Promise<{ error?: string; offline?: boolean }>;
  signInWithGoogle: () => Promise<void>;
  signInWithGithub: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ error?: string; needsVerification?: boolean; offline?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  updatePassword: (password: string) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      if (data) {
        setProfile(data as unknown as UserProfile);
      }
    } catch (err) {
      console.warn('Failed to fetch profile from Supabase:', err);
      setProfile({
        id: userId,
        email: userId.startsWith('wallet-') ? `${userId.substring(7)}@wallet.blockacre.app` : 'user@blockacre.app',
        full_name: userId.startsWith('wallet-') ? `${userId.substring(7).slice(0, 6)}...${userId.substring(7).slice(-4)}` : 'BlockAcre User',
        avatar_url: null,
      });
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  useEffect(() => {
    const savedMock = readMockSession();
    if (savedMock) {
      setSession(savedMock);
      setUser(savedMock.user);
      fetchProfile(savedMock.user.id).catch(() => {});
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession()
      .then(({ data: { session: currentSession } }) => {
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        if (currentSession?.user) {
          fetchProfile(currentSession.user.id).catch(() => {});
        }
      })
      .catch((err) => {
        console.error('Failed to get session:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      const isMockActive = !!readMockSession();
      if (isMockActive && !currentSession) {
        return;
      }

      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        fetchProfile(currentSession.user.id).catch(() => {});
      } else {
        setProfile(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const applyMockSession = useCallback((mockUser: User, mockSession: Session) => {
    persistMockSession(mockSession);
    setSession(mockSession);
    setUser(mockUser);
    setProfile({
      id: mockUser.id,
      email: mockUser.email!,
      full_name: (mockUser.user_metadata?.full_name as string | undefined) || mockUser.email!.split('@')[0],
      avatar_url: null,
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { error, data } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (!isBackendUnavailable(error)) {
          return { error: error.message };
        }
      } else if (data.session && data.user) {
        setSession(data.session);
        setUser(data.user);
        await fetchProfile(data.user.id);
        return {};
      } else if (data.user) {
        return {};
      }
    } catch (err) {
      if (!isBackendUnavailable(err)) {
        return { error: err instanceof Error ? err.message : 'Sign in failed.' };
      }
      console.warn('Supabase unreachable — using local email session.', err);
    }

    const mockUser = createMockEmailUser(email);
    const mockSession = createMockSession(mockUser);
    applyMockSession(mockUser, mockSession);
    return { offline: true };
  }, [applyMockSession, fetchProfile]);

  const signInWithWallet = useCallback(async (options?: { provider?: import('../lib/fuji').InjectedEthereum; address?: string }) => {
    try {
      const result = await authenticateWithWallet(options);
      if (result.error) {
        return { error: result.error };
      }
      if (result.session && result.user) {
        setSession(result.session);
        setUser(result.user);
        setProfile({
          id: result.user.id,
          email: result.user.email!,
          full_name: result.user.user_metadata?.full_name || result.user.email!.split('@')[0],
          avatar_url: null,
        });
      }
      return { offline: result.offline };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Wallet sign-in failed' };
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
  }, []);

  const signInWithGithub = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
  }, []);

  const signInWithMicrosoft = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) throw error;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string) => {
      try {
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
          },
        });

        if (error) {
          if (!isBackendUnavailable(error)) {
            return { error: error.message };
          }
        } else if (data.user) {
          if (!data.session) {
            return { needsVerification: true };
          }
          setSession(data.session);
          setUser(data.user);
          setProfile({
            id: data.user.id,
            email: data.user.email!,
            full_name: fullName || data.user.user_metadata?.full_name || data.user.email!.split('@')[0],
            avatar_url: null,
          });
          return {};
        }
      } catch (err) {
        if (!isBackendUnavailable(err)) {
          return { error: err instanceof Error ? err.message : 'Sign up failed.' };
        }
        console.warn('Supabase unreachable — using local email signup.', err);
      }

      const mockUser = createMockEmailUser(email, fullName);
      const mockSession = createMockSession(mockUser);
      applyMockSession(mockUser, mockSession);
      return { offline: true };
    },
    [applyMockSession],
  );

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/update-password`,
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    clearMockSession();
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Sign out failed:', err);
    }
    setUser(null);
    setSession(null);
    setProfile(null);
  }, []);

  const value: AuthContextValue = {
    user,
    session,
    profile,
    isLoading,
    isAuthenticated: !!user,
    signIn,
    signInWithWallet,
    signInWithGoogle,
    signInWithGithub,
    signInWithMicrosoft,
    signUp,
    signOut,
    refreshProfile,
    resetPassword,
    updatePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}